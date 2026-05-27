import pytest
from unittest.mock import patch, MagicMock


def _create_file_with_content(db, ontology_id, filename, content):
    """Helper: insert an UploadedFile with converted_md content."""
    from app.models.file import UploadedFile
    import uuid
    f = UploadedFile(
        id=str(uuid.uuid4()),
        ontology_id=ontology_id,
        filename=filename,
        file_path=f"/fake/{filename}",
        file_size=len(content),
        mime_type="text/markdown",
        converted_md=content,
    )
    db.add(f)
    db.commit()
    return f


def _create_prompt(db, name, domain, content):
    """Helper: insert a Prompt."""
    from app.models.prompt import Prompt
    import uuid
    p = Prompt(
        id=str(uuid.uuid4()),
        name=name,
        domain=domain,
        content=content,
        version="v1.0",
        created_by="test-user",
    )
    db.add(p)
    db.commit()
    return p


# ── Schema validation ────────────────────────────────────────────────────

def test_suggest_prompt_returns_200(client, auth_headers, ontology, db):
    """suggest-prompt returns 200 with valid schema."""
    _create_file_with_content(db, ontology["id"], "test.md", "供应商 A 提供电子产品")
    _create_prompt(db, "供应链本体提取", "供应链", "extract supply chain")

    r = client.post(f"/api/v1/ontologies/{ontology['id']}/suggest-prompt",
                    headers=auth_headers)
    assert r.status_code == 200
    data = r.json()["data"]
    assert "prompt_id" in data
    assert "prompt_name" in data
    assert "domain" in data
    assert "confidence" in data
    assert "reason" in data


def test_suggest_prompt_no_files_returns_fallback(client, auth_headers, ontology, db):
    """When no files uploaded, returns default '其他' prompt."""
    _create_prompt(db, "通用本体提取", "其他", "general extract")
    r = client.post(f"/api/v1/ontologies/{ontology['id']}/suggest-prompt",
                    headers=auth_headers)
    assert r.status_code == 200
    data = r.json()["data"]
    assert data["domain"] == "其他"
    assert data["prompt_name"] == "通用本体提取"


def test_suggest_prompt_requires_auth(client, ontology):
    """Without token, returns 403."""
    r = client.post(f"/api/v1/ontologies/{ontology['id']}/suggest-prompt")
    assert r.status_code == 403


def test_suggest_prompt_ontology_not_found(client, auth_headers):
    """Non-existent ontology returns 404."""
    r = client.post("/api/v1/ontologies/nonexistent-id/suggest-prompt",
                    headers=auth_headers)
    assert r.status_code == 404


# ── LLM integration (mocked) ─────────────────────────────────────────────

@patch("app.routers.ontologies._call_llm_for_suggestion")
def test_suggest_prompt_supply_chain(mock_llm, client, auth_headers, ontology, db):
    """LLM returns '供应链' → matches supply chain prompt."""
    mock_llm.return_value = '{"domain": "供应链", "confidence": 0.95, "reason": "文档涉及供应商和采购"}'

    _create_file_with_content(db, ontology["id"], "sc.md", "供应商管理 采购订单 物料库存")
    _create_prompt(db, "供应链本体提取", "供应链", "extract supply chain")

    r = client.post(f"/api/v1/ontologies/{ontology['id']}/suggest-prompt",
                    headers=auth_headers)
    data = r.json()["data"]
    assert data["domain"] == "供应链"
    assert data["prompt_name"] == "供应链本体提取"
    assert data["confidence"] == 0.95
    mock_llm.assert_called_once()


@patch("app.routers.ontologies._call_llm_for_suggestion")
def test_suggest_prompt_medical(mock_llm, client, auth_headers, ontology, db):
    """LLM returns '医疗' → matches medical prompt."""
    mock_llm.return_value = '{"domain": "医疗", "confidence": 0.90, "reason": "文档描述疾病和治疗方案"}'

    _create_file_with_content(db, ontology["id"], "med.md", "高血压 糖尿病 治疗方案")
    _create_prompt(db, "医疗本体提取", "医疗", "extract medical")

    r = client.post(f"/api/v1/ontologies/{ontology['id']}/suggest-prompt",
                    headers=auth_headers)
    data = r.json()["data"]
    assert data["domain"] == "医疗"
    assert data["prompt_name"] == "医疗本体提取"


@patch("app.routers.ontologies._call_llm_for_suggestion")
def test_suggest_prompt_llm_returns_unknown_domain(mock_llm, client, auth_headers, ontology, db):
    """LLM returns unknown domain → falls back to '其他'."""
    mock_llm.return_value = '{"domain": "未知领域", "confidence": 0.5, "reason": "无法判断"}'

    _create_file_with_content(db, ontology["id"], "misc.md", "一些无关内容")
    _create_prompt(db, "通用本体提取", "其他", "general extract")

    r = client.post(f"/api/v1/ontologies/{ontology['id']}/suggest-prompt",
                    headers=auth_headers)
    data = r.json()["data"]
    assert data["domain"] == "其他"
    assert data["prompt_name"] == "通用本体提取"


@patch("app.routers.ontologies._call_llm_for_suggestion")
def test_suggest_prompt_llm_timeout_falls_back(mock_llm, client, auth_headers, ontology, db):
    """LLM timeout → graceful fallback to default prompt."""
    mock_llm.side_effect = TimeoutError("LLM timeout")

    _create_file_with_content(db, ontology["id"], "timeout.md", "内容")
    _create_prompt(db, "通用本体提取", "其他", "general")

    r = client.post(f"/api/v1/ontologies/{ontology['id']}/suggest-prompt",
                    headers=auth_headers)
    assert r.status_code == 200
    data = r.json()["data"]
    assert data["prompt_name"] == "通用本体提取"
    assert data["confidence"] == 0.5  # low confidence for fallback


@patch("app.routers.ontologies._call_llm_for_suggestion")
def test_suggest_prompt_llm_invalid_json_falls_back(mock_llm, client, auth_headers, ontology, db):
    """LLM returns unparseable text → falls back to default."""
    mock_llm.return_value = "这不是JSON格式"

    _create_file_with_content(db, ontology["id"], "bad.md", "内容")
    _create_prompt(db, "通用本体提取", "其他", "general")

    r = client.post(f"/api/v1/ontologies/{ontology['id']}/suggest-prompt",
                    headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["data"]["prompt_name"] == "通用本体提取"


# ── Prompt matching ──────────────────────────────────────────────────────

@patch("app.routers.ontologies._call_llm_for_suggestion")
def test_suggest_prompt_matches_by_domain_not_name(mock_llm, client, auth_headers, ontology, db):
    """LLM returns domain → matched by domain field, not prompt name."""
    mock_llm.return_value = '{"domain": "财务", "confidence": 0.88, "reason": "财务报表"}'

    _create_file_with_content(db, ontology["id"], "fin.md", "资产负债表 利润")
    _create_prompt(db, "我的财务模板", "财务", "financial extract")

    r = client.post(f"/api/v1/ontologies/{ontology['id']}/suggest-prompt",
                    headers=auth_headers)
    data = r.json()["data"]
    assert data["prompt_name"] == "我的财务模板"
    assert data["domain"] == "财务"


@patch("app.routers.ontologies._call_llm_for_suggestion")
def test_suggest_prompt_no_matching_domain_prompt(mock_llm, client, auth_headers, ontology, db):
    """LLM returns domain but no prompt exists for it → fallback to 通用."""
    mock_llm.return_value = '{"domain": "能源", "confidence": 0.7, "reason": "能源相关"}'

    _create_file_with_content(db, ontology["id"], "energy.md", "太阳能 风电")
    _create_prompt(db, "通用本体提取", "其他", "general")

    r = client.post(f"/api/v1/ontologies/{ontology['id']}/suggest-prompt",
                    headers=auth_headers)
    data = r.json()["data"]
    # Should fall back to 通用 since no 能源 prompt exists
    assert data["prompt_name"] == "通用本体提取"
