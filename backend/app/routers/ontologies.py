from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from app.deps import get_db, get_current_user
from app.models.ontology import OntologyProject
from app.models.prompt import Prompt
from app.models.file import UploadedFile
from app.models.user import User
from app.schemas.ontology import OntologyCreate, OntologyOut, OntologyListItem, OntologyUpdate
from app.schemas.prompt import PromptSuggestion
import uuid
import json
import re

router = APIRouter()

@router.get("")
def list_ontologies(
    name: Optional[str] = None,
    page: int = 1, page_size: int = 20,
    db: Session = Depends(get_db), _=Depends(get_current_user)
):
    q = db.query(OntologyProject)
    if name:
        q = q.filter(OntologyProject.name.ilike(f"%{name}%"))
    total = q.count()
    items = q.order_by(OntologyProject.updated_at.desc()).offset((page-1)*page_size).limit(page_size).all()
    return {"data": {"items": [OntologyListItem.model_validate(i).model_dump() for i in items], "total": total, "page": page, "page_size": page_size}}

@router.post("", status_code=201)
def create_ontology(body: OntologyCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing = db.query(OntologyProject).filter(OntologyProject.name.ilike(body.name)).first()
    if existing:
        raise HTTPException(status_code=409, detail={"error": "DUPLICATE_NAME", "message": f"Ontology 名称「{body.name}」已存在", "existing_id": existing.id})
    project = OntologyProject(id=str(uuid.uuid4()), name=body.name, domain=body.domain,
                               description=body.description, created_by=current_user.id)
    db.add(project); db.commit(); db.refresh(project)
    return {"data": OntologyOut.model_validate(project).model_dump()}

@router.get("/{ontology_id}")
def get_ontology(ontology_id: str, db: Session = Depends(get_db), _=Depends(get_current_user)):
    p = db.query(OntologyProject).filter(OntologyProject.id == ontology_id).first()
    if not p:
        raise HTTPException(404, "Not found")
    return {"data": OntologyOut.model_validate(p).model_dump()}

@router.put("/{ontology_id}")
def update_ontology(ontology_id: str, body: OntologyUpdate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    p = db.query(OntologyProject).filter(OntologyProject.id == ontology_id).first()
    if not p:
        raise HTTPException(404, "Not found")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(p, k, v)
    db.commit(); db.refresh(p)
    return {"data": OntologyOut.model_validate(p).model_dump()}

@router.delete("/{ontology_id}", status_code=204)
def delete_ontology(ontology_id: str, db: Session = Depends(get_db), _=Depends(get_current_user)):
    p = db.query(OntologyProject).filter(OntologyProject.id == ontology_id).first()
    if not p:
        raise HTTPException(404, "Not found")
    db.delete(p); db.commit()


# ── Auto-prompt suggestion ────────────────────────────────────────────────

VALID_DOMAINS = ["供应链", "采购", "财务", "医疗", "金融", "法律", "教育", "科技", "制造", "能源", "其他"]


def _call_llm_for_suggestion(text: str, domains: list[str]) -> str:
    """Call LLM to classify document domain. Returns raw JSON string."""
    from app.models.model_config import ModelConfig
    from app.services.encryption_service import decrypt
    from app.services.llm_service import _call_llm
    from app.database import SessionLocal

    db = SessionLocal()
    try:
        model_cfg = db.query(ModelConfig).first()
        if not model_cfg:
            raise ValueError("No model configured")
        api_key = decrypt(model_cfg.api_key_encrypted or "")
        api_base = model_cfg.api_base
        model_name = (model_cfg.models or ["mimo-v2.5"])[0]
        provider = model_cfg.provider
    finally:
        db.close()

    domain_list = "、".join(domains)
    system_msg = (
        "你是一个文档分类专家。根据文档内容判断其所属领域。\n\n"
        f"可选领域：{domain_list}\n\n"
        "返回JSON（不要有其他文字）：\n"
        '{"domain": "领域名", "confidence": 0.95, "reason": "判断依据（一句话）"}'
    )
    user_msg = f"请判断以下文档属于哪个领域：\n\n{text[:1500]}"

    messages = [
        {"role": "system", "content": system_msg},
        {"role": "user", "content": user_msg},
    ]
    return _call_llm(provider, api_key, api_base, model_name, messages)


def _parse_suggestion(raw: str) -> dict:
    """Parse LLM response into structured suggestion."""
    text = raw.strip()
    text = re.sub(r'^```(?:json)?\s*\n?', '', text, flags=re.IGNORECASE)
    text = re.sub(r'\n?```\s*$', '', text).strip()

    try:
        result = json.loads(text)
        if isinstance(result, dict) and "domain" in result:
            return result
    except json.JSONDecodeError:
        pass

    start, end = text.find('{'), text.rfind('}')
    if start != -1 and end > start:
        try:
            result = json.loads(text[start:end + 1])
            if isinstance(result, dict) and "domain" in result:
                return result
        except json.JSONDecodeError:
            pass

    raise ValueError(f"Cannot parse suggestion: {raw[:200]}")


@router.post("/{ontology_id}/suggest-prompt")
def suggest_prompt(ontology_id: str, db: Session = Depends(get_db), _=Depends(get_current_user)):
    """Analyze uploaded files and suggest the best prompt template."""
    project = db.query(OntologyProject).filter(OntologyProject.id == ontology_id).first()
    if not project:
        raise HTTPException(404, "Ontology not found")

    files = db.query(UploadedFile).filter(UploadedFile.ontology_id == ontology_id).all()
    combined = "\n\n".join(f.converted_md or "" for f in files if f.converted_md)

    if not combined.strip():
        default = db.query(Prompt).filter(Prompt.domain == "其他", Prompt.name == "通用本体提取").first()
        if not default:
            default = db.query(Prompt).filter(Prompt.domain == "其他").first()
        if default:
            return {"data": PromptSuggestion(
                prompt_id=default.id, prompt_name=default.name,
                domain=default.domain, confidence=0.5,
                reason="未上传文件，使用通用模板",
            ).model_dump()}
        raise HTTPException(500, "No default prompt found")

    try:
        raw = _call_llm_for_suggestion(combined, VALID_DOMAINS)
        parsed = _parse_suggestion(raw)
    except Exception:
        default = db.query(Prompt).filter(Prompt.domain == "其他").first()
        if default:
            return {"data": PromptSuggestion(
                prompt_id=default.id, prompt_name=default.name,
                domain=default.domain, confidence=0.5,
                reason="LLM 分析失败，使用通用模板",
            ).model_dump()}
        raise HTTPException(500, "LLM failed and no default prompt")

    domain = parsed.get("domain", "其他")
    if domain not in VALID_DOMAINS:
        domain = "其他"

    matched = db.query(Prompt).filter(Prompt.domain == domain).first()
    if not matched:
        matched = db.query(Prompt).filter(Prompt.domain == "其他").first()

    if not matched:
        raise HTTPException(500, "No prompt available")

    return {"data": PromptSuggestion(
        prompt_id=matched.id,
        prompt_name=matched.name,
        domain=matched.domain,
        confidence=min(parsed.get("confidence", 0.8), 0.99),
        reason=parsed.get("reason", "基于文档内容分析"),
    ).model_dump()}
