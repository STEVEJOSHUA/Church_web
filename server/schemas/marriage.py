from typing import Optional
from datetime import date

from pydantic import BaseModel, model_validator

from schemas.person import PersonCreate


class MarriageCreate(BaseModel):
    personId: str
    spousePersonId: Optional[str] = None
    newSpouse: Optional[PersonCreate] = None
    weddingDate: date

    @model_validator(mode="after")
    def one_spouse_source(self):
        has_existing = bool(self.spousePersonId)
        has_new = self.newSpouse is not None
        if has_existing == has_new:
            raise ValueError("Exactly one of spousePersonId or newSpouse is required")
        return self
