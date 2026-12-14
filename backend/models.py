from typing import Annotated
from urllib.parse import urlparse

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Identifier = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_-]{1,160}$")]


class Reps(BaseModel):
    min: int = Field(ge=1, le=999)
    max: int = Field(ge=1, le=999)
    perSide: bool = False

    @model_validator(mode="after")
    def validate_range_order(self):
        if self.min > self.max:
            raise ValueError("Range minimum exceeds maximum")
        return self


class Rest(BaseModel):
    min: int = Field(ge=0, le=3600)
    max: int = Field(ge=0, le=3600)

    @model_validator(mode="after")
    def validate_range_order(self):
        if self.min > self.max:
            raise ValueError("Range minimum exceeds maximum")
        return self


class ExerciseInfo(BaseModel):
    model_config = ConfigDict(extra="allow")
    id: Identifier
    name: Name
    nameEn: str = Field(default="", max_length=200)
    primaryMuscles: list[Name] = Field(default_factory=list, max_length=30)
    secondaryMuscles: list[Name] = Field(default_factory=list, max_length=30)
    equipment: str = Field(default="", max_length=100)
    technique: str = Field(default="", max_length=12000)
    imageUrl: str = Field(default="", max_length=2000)
    imageSourceUrl: str = Field(default="", max_length=2000)
    previousExerciseIds: list[Identifier] = Field(default_factory=list, max_length=40)

    @field_validator("imageUrl", "imageSourceUrl")
    @classmethod
    def validate_web_url(cls, value: str) -> str:
        parsed_url = urlparse(value)
        if value and (parsed_url.scheme not in ("http", "https") or not parsed_url.netloc):
            raise ValueError("Use an http(s) URL")
        return value


class CustomExercise(ExerciseInfo):
    model_config = ConfigDict(extra="forbid")
    id: None = None
    previousExerciseIds: None = None


class ExerciseTarget(BaseModel):
    id: Identifier
    sets: int = Field(ge=1, le=20)
    reps: Reps
    restSeconds: Rest
    weightKg: float | None = Field(default=None, ge=0, le=2000, allow_inf_nan=False)


class DayInput(BaseModel):
    id: Identifier
    name: Name
    weekday: str = Field(
        default="", pattern=r"^(|monday|tuesday|wednesday|thursday|friday|saturday|sunday)$"
    )
    muscleGroups: list[Name] = Field(default_factory=list, max_length=30)
    exercises: list[ExerciseTarget] = Field(min_length=1, max_length=40)

    @model_validator(mode="after")
    def validate_day_exercises(self):
        if len({exercise.id for exercise in self.exercises}) != len(self.exercises):
            raise ValueError("Duplicate exercise in day")
        if sum(exercise.sets for exercise in self.exercises) > 100:
            raise ValueError("Maximum 100 sets per workout")
        return self


class PlanInput(BaseModel):
    version: int = Field(ge=1)
    name: Name
    goal: str = Field(max_length=1000)
    days: list[DayInput] = Field(min_length=1, max_length=14)

    @model_validator(mode="after")
    def validate_unique_days(self):
        if len({day.id for day in self.days}) != len(self.days):
            raise ValueError("Duplicate day ID")
        return self


class SetResult(BaseModel):
    exerciseId: str
    number: int = Field(ge=1)
    weight: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    reps: int = Field(ge=1, le=999)


class Workout(BaseModel):
    id: str = Field(min_length=1, max_length=100)
    day: str
    planVersion: int | None = Field(default=None, ge=1)
    startedAt: AwareDatetime
    completedAt: AwareDatetime
    sets: list[SetResult] = Field(min_length=1, max_length=100)
    feedback: str = Field(default="", max_length=2000)
