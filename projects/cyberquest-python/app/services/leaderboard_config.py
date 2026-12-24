"""Configuration for the public season calendar and planned rewards."""
from calendar import monthrange
from datetime import date
import logging
import os
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field, ValidationError, model_validator


DEFAULT_CONFIG = Path(__file__).resolve().parents[1] / 'config' / 'leaderboard.json'
logger = logging.getLogger(__name__)


class Season(BaseModel):
    title: str = Field(min_length=1, max_length=60)
    schedule: Literal['monthly', 'fixed']
    start: date | None = None
    end: date | None = None

    @model_validator(mode='after')
    def valid_window(self):
        if self.schedule == 'fixed' and (not self.start or not self.end or self.start > self.end):
            raise ValueError('A fixed season requires an ordered start and end date.')
        return self

    def window(self, today):
        if self.schedule == 'monthly':
            return today.replace(day=1), today.replace(day=monthrange(today.year, today.month)[1])
        return self.start, self.end


class Reward(BaseModel):
    rank: Literal[1, 2, 3]
    title: str = Field(min_length=1, max_length=60)
    description: str = Field(min_length=1, max_length=250)


class LeaderboardConfig(BaseModel):
    season: Season | None = None
    rewards: list[Reward] = Field(default_factory=list, max_length=3)

    @model_validator(mode='after')
    def unique_reward_ranks(self):
        if len({item.rank for item in self.rewards}) != len(self.rewards):
            raise ValueError('Reward ranks must be unique.')
        return self


def season_data(today):
    path = Path(os.environ.get('CYBERQUEST_LEADERBOARD_CONFIG') or DEFAULT_CONFIG)
    try:
        config = LeaderboardConfig.model_validate_json(path.read_text(encoding='utf-8-sig'))
    except (OSError, UnicodeError, ValidationError):
        logger.warning('Leaderboard configuration is unavailable or invalid.')
        return dict(season=None, rewards=[])
    season = None
    if config.season:
        start, end = config.season.window(today)
        status = 'upcoming' if today < start else 'ended' if today > end else 'active'
        season = dict(title=config.season.title, start=start.isoformat(), end=end.isoformat(), status=status)
    return dict(season=season, rewards=[item.model_dump() for item in sorted(config.rewards, key=lambda r: r.rank)])
