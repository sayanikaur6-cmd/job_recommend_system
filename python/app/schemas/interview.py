from typing import Dict, Any, Optional, Literal
from pydantic import BaseModel, Field, ConfigDict


InterviewCategory = Literal[
    "Aptitude",
    "Technical",
    "Coding",
    "HR",
    "Completed"
]


# ==============================
# START INTERVIEW REQUEST
# ==============================

class StartRequest(BaseModel):

    role: str = Field(
        default="Software Engineer",
        min_length=1
    )

    company: Optional[str] = None

    experience: Optional[str] = None


# ==============================
# CHAT REQUEST
# ==============================

class ChatRequest(BaseModel):

    session_id: str = Field(min_length=1)

    message: str = Field(min_length=1)

    question_number: Optional[int] = Field(
        default=None,
        ge=1,
        le=12
    )


# ==============================
# AI TURN VALIDATION
# ==============================

class InterviewTurn(BaseModel):

    model_config = ConfigDict(extra="forbid")

    evaluation: str = ""

    question: str = ""


# ==============================
# INTERVIEW QUESTION
# ==============================

class InterviewQuestion(BaseModel):

    question_number: int = Field(
        ge=1,
        le=12
    )

    category: InterviewCategory

    question: str = Field(min_length=1)


# ==============================
# CANDIDATE ANSWER HISTORY
# ==============================

class InterviewAnswer(BaseModel):

    question_number: int = Field(
        ge=1,
        le=12
    )

    category: InterviewCategory

    question: str

    answer: str

    evaluation: str

    score: Optional[float] = Field(
        default=None,
        ge=0,
        le=10
    )


# ==============================
# START INTERVIEW RESPONSE
# ==============================

class StartResponse(BaseModel):

    session_id: str

    response: str

    question: Optional[str] = None

    category: InterviewCategory = "Aptitude"

    question_number: int = Field(
        default=1,
        ge=1,
        le=12
    )

    max_questions: int = Field(
        default=12,
        ge=1,
        le=12
    )

    is_complete: bool = False

    company: Optional[str] = None

    role: Optional[str] = None


# ==============================
# CHAT RESPONSE
# ==============================

class ChatResponse(BaseModel):

    is_complete: bool

    response: Optional[str] = None

    evaluation: Optional[str] = None

    question: Optional[str] = None

    category: Optional[InterviewCategory] = None

    question_number: Optional[int] = Field(
        default=None,
        ge=1,
        le=12
    )

    evaluated_question_number: Optional[int] = Field(
        default=None,
        ge=1,
        le=12
    )

    max_questions: Optional[int] = Field(
        default=12,
        ge=1,
        le=12
    )

    answered_questions: Optional[int] = Field(
        default=None,
        ge=0,
        le=12
    )

    raw_response: Optional[str] = None

    structured_result: Optional[Dict[str, Any]] = None

    text_summary: Optional[str] = None