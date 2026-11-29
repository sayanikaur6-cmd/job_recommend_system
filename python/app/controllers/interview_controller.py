import json
import logging

from fastapi import HTTPException
from starlette.concurrency import run_in_threadpool

from app.schemas.interview import (
    StartRequest,
    ChatRequest,
    StartResponse,
    ChatResponse,
    InterviewTurn
)

from app.services.ollama_service import interview_service
from app.core.config import settings


logger = logging.getLogger(__name__)


class InterviewController:

    _active_sessions = set()

    # ==============================
    # CATEGORY MANAGEMENT
    # ==============================

    @staticmethod
    def get_category(question_number: int):

        if 1 <= question_number <= 3:
            return "Aptitude"

        if 4 <= question_number <= 8:
            return "Technical"

        if 9 <= question_number <= 10:
            return "Coding"

        if 11 <= question_number <= 12:
            return "HR"

        return "Completed"

    # ==============================
    # PARSE AI RESPONSE
    # ==============================

    @staticmethod
    def parse_ai_response(raw_response):

        try:

            if isinstance(raw_response, dict):
                data = raw_response

            elif isinstance(raw_response, str):

                cleaned = raw_response.strip()

                if cleaned.startswith("```json"):
                    cleaned = cleaned[7:]

                elif cleaned.startswith("```"):
                    cleaned = cleaned[3:]

                if cleaned.endswith("```"):
                    cleaned = cleaned[:-3]

                data = json.loads(cleaned.strip())

            else:
                raise ValueError("Invalid response type")

            turn = InterviewTurn.model_validate(data)

            return {
                "evaluation": turn.evaluation.strip(),
                "question": turn.question.strip()
            }

        except Exception as e:

            logger.error("AI JSON parsing failed: %s", e)

            raise HTTPException(
                status_code=502,
                detail="AI returned an invalid structured response"
            )

    # ==============================
    # START INTERVIEW
    # ==============================

    @staticmethod
    async def start_interview(
        request: StartRequest
    ) -> StartResponse:

        role = request.role.strip()

        company = (
            request.company.strip()
            if request.company
            else None
        )

        if not role:
            raise HTTPException(
                status_code=400,
                detail="Job role is required"
            )

        try:

            interview_role = (
                f"{role} at {company}"
                if company
                else role
            )

            session_id, ai_reply = await run_in_threadpool(
                interview_service.start_new_session,
                interview_role
            )

            parsed = InterviewController.parse_ai_response(
                ai_reply
            )

            question = parsed["question"]

            if not question:

                raise HTTPException(
                    status_code=502,
                    detail="AI failed to generate a question"
                )

            if parsed["evaluation"]:

                raise HTTPException(
                    status_code=502,
                    detail="Unexpected evaluation in first question"
                )

            return StartResponse(
                session_id=session_id,
                response=question,
                question=question,
                category="Aptitude",
                question_number=1,
                max_questions=settings.MAX_QUESTIONS,
                is_complete=False,
                company=company,
                role=role
            )

        except HTTPException:
            raise

        except Exception:

            logger.exception("Interview initialization failed")

            raise HTTPException(
                status_code=500,
                detail="Unable to start interview"
            )

    # ==============================
    # HANDLE CANDIDATE ANSWER
    # ==============================

    @staticmethod
    async def handle_chat(
        request: ChatRequest
    ) -> ChatResponse:

        session_id = request.session_id

        user_message = request.message.strip()

        if not user_message:

            raise HTTPException(
                status_code=400,
                detail="Empty response received"
            )

        if session_id in InterviewController._active_sessions:

            raise HTTPException(
                status_code=409,
                detail="Previous answer is still processing"
            )

        InterviewController._active_sessions.add(
            session_id
        )

        try:

            result = await run_in_threadpool(
                interview_service.process_chat,
                session_id,
                user_message
            )

            if not isinstance(result, dict):

                raise HTTPException(
                    status_code=502,
                    detail="Invalid interview service response"
                )

            # ==============================
            # FINAL EVALUATION
            # ==============================

            if result.get("is_complete", False):

                result["category"] = "Completed"

                result["max_questions"] = (
                    settings.MAX_QUESTIONS
                )

                result["question"] = None

                return ChatResponse(**result)

            # ==============================
            # VALIDATE QUESTION NUMBER
            # ==============================

            question_number = result.get(
                "question_number"
            )

            if (
                not isinstance(question_number, int)
                or not 2 <= question_number <= settings.MAX_QUESTIONS
            ):

                raise HTTPException(
                    status_code=502,
                    detail="Invalid question number"
                )

            if (
                request.question_number is not None
                and question_number != request.question_number + 1
            ):

                raise HTTPException(
                    status_code=409,
                    detail="Interview question sequence mismatch"
                )

            # ==============================
            # EXTRACT QUESTION AND EVALUATION
            # ==============================

            if result.get("question"):

                parsed = InterviewController.parse_ai_response({
                    "evaluation": result.get("evaluation") or "",
                    "question": result["question"]
                })

            else:

                parsed = InterviewController.parse_ai_response(
                    result.get("response", "")
                )

            evaluation = parsed["evaluation"]

            question = parsed["question"]

            if not question or not evaluation:

                raise HTTPException(
                    status_code=502,
                    detail="Missing question or evaluation"
                )

            category = InterviewController.get_category(
                question_number
            )

            return ChatResponse(
                is_complete=False,
                response=evaluation,
                evaluation=evaluation,
                question=question,
                category=category,
                question_number=question_number,
                evaluated_question_number=question_number - 1,
                answered_questions=question_number - 1,
                max_questions=settings.MAX_QUESTIONS
            )

        except KeyError:

            raise HTTPException(
                status_code=404,
                detail="Session not found"
            )

        except HTTPException:
            raise

        except Exception:

            logger.exception("Interview processing failed")

            raise HTTPException(
                status_code=500,
                detail="Unable to process interview answer"
            )

        finally:

            InterviewController._active_sessions.discard(
                session_id
            )