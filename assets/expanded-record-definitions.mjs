// Versioned definitions only. Generated rankings never belong here.
export const expandedRecordDefinitions = [
  {
    "key": "highest-score",
    "label": "Highest regular-season score",
    "group": "Single-game",
    "description": "Highest recovered team total in one regular-season matchup.",
    "unit": "pts",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "lowest-score",
    "label": "Lowest regular-season score",
    "group": "Single-game",
    "description": "Lowest recovered team total in one regular-season matchup.",
    "unit": "pts",
    "direction": "low",
    "qualifier": null
  },
  {
    "key": "highest-score-loss",
    "label": "Most points in a loss",
    "group": "Single-game",
    "description": "A high-scoring defeat; regular-season matchups only.",
    "unit": "pts",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "lowest-score-win",
    "label": "Fewest points in a win",
    "group": "Single-game",
    "description": "A win achieved with the fewest team points in a regular-season matchup.",
    "unit": "pts",
    "direction": "low",
    "qualifier": null
  },
  {
    "key": "biggest-win",
    "label": "Largest regular-season victory",
    "group": "Single-game",
    "description": "Largest verified winning margin.",
    "unit": "pts",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "narrowest-win",
    "label": "Closest regular-season victory",
    "group": "Single-game",
    "description": "Smallest strictly positive winning margin.",
    "unit": "pts",
    "direction": "low",
    "qualifier": null
  },
  {
    "key": "biggest-defeat",
    "label": "Largest regular-season defeat",
    "group": "Single-game",
    "description": "Largest negative margin in a regular-season loss.",
    "unit": "pts",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "narrowest-defeat",
    "label": "Closest regular-season defeat",
    "group": "Single-game",
    "description": "Smallest strictly positive losing margin.",
    "unit": "pts",
    "direction": "low",
    "qualifier": null
  },
  {
    "key": "giant-slayer-win",
    "label": "Highest opponent score overcome",
    "group": "Single-game",
    "description": "Highest points scored by an opponent in a game the manager still won.",
    "unit": "opponent pts",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "most-wins",
    "label": "Career regular-season wins",
    "group": "Career",
    "description": "Count of victories in the recovered regular-season matchup ledger.",
    "unit": "wins",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "most-games",
    "label": "Most recorded regular-season games",
    "group": "Career",
    "description": "Count of recorded regular-season matchups in the canonical ledger.",
    "unit": "games",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "win-rate",
    "label": "Best career winning percentage",
    "group": "Career",
    "description": "Win rate from 60 or more recorded regular-season games; ties count as half a win.",
    "unit": "%",
    "direction": "high",
    "qualifier": "At least 60 recovered games"
  },
  {
    "key": "career-points",
    "label": "Most regular-season points scored",
    "group": "Career",
    "description": "Sum of recovered weekly team scores, not player-level scoring.",
    "unit": "pts",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "career-ppg",
    "label": "Highest career points per game",
    "group": "Career",
    "description": "Average recovered regular-season score, minimum 60 games.",
    "unit": "ppg",
    "direction": "high",
    "qualifier": "At least 60 recovered games"
  },
  {
    "key": "points-against",
    "label": "Most points faced",
    "group": "Career",
    "description": "Sum of opposing team scores; this reflects schedule and matchup results, not actual defensive play.",
    "unit": "pts",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "hundred-club",
    "label": "Most 100-point games",
    "group": "Career",
    "description": "Regular-season scores of 100 or more points.",
    "unit": "games",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "one-twenty-club",
    "label": "Most 120-point games",
    "group": "Career",
    "description": "Regular-season scores of 120 or more points.",
    "unit": "games",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "one-forty-club",
    "label": "Most 140-point games",
    "group": "Career",
    "description": "Regular-season scores of 140 or more points.",
    "unit": "games",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "one-sixty-club",
    "label": "Most 160-point games",
    "group": "Career",
    "description": "Regular-season scores of 160 or more points.",
    "unit": "games",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "wins-vs-130",
    "label": "Wins despite opponent scoring 130+",
    "group": "Career",
    "description": "Recovered regular-season wins against opponents who scored 130 or more.",
    "unit": "wins",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "wins-below-100",
    "label": "Wins while scoring below 100",
    "group": "Career",
    "description": "Recovered regular-season wins with fewer than 100 points scored.",
    "unit": "wins",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "high-score-losses",
    "label": "120+ point losses",
    "group": "Career",
    "description": "Recovered regular-season defeats despite scoring at least 120.",
    "unit": "losses",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "nailbiters",
    "label": "Wins by 3 points or fewer",
    "group": "Career",
    "description": "Wins with a positive margin no greater than 3.00 points.",
    "unit": "wins",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "one-score-drama",
    "label": "Games decided by 3 points or fewer",
    "group": "Career",
    "description": "Recorded regular-season matchups with absolute margin no greater than 3.00.",
    "unit": "games",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "thirty-plus-wins",
    "label": "Blowout wins by 30+",
    "group": "Career",
    "description": "Wins by at least 30.00 fantasy points.",
    "unit": "wins",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "winning-streak",
    "label": "Longest documented winning streak",
    "group": "Career",
    "description": "Consecutive recorded regular-season appearances ending with a win.",
    "unit": "games",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "scoring-streak-100",
    "label": "Longest consecutive 100-point run",
    "group": "Career",
    "description": "Consecutive recorded regular-season appearances with 100+ scored.",
    "unit": "games",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "scoring-streak-120",
    "label": "Longest consecutive 120-point run",
    "group": "Career",
    "description": "Consecutive recorded regular-season appearances with 120+ scored.",
    "unit": "games",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "season-points",
    "label": "Most points in a season",
    "group": "Season",
    "description": "Highest recovered regular-season point total; completed seasons with at least 12 recorded games.",
    "unit": "pts",
    "direction": "high",
    "qualifier": "Verified completed seasons; ≥12 recorded games"
  },
  {
    "key": "season-average",
    "label": "Highest season scoring average",
    "group": "Season",
    "description": "Average points per recovered regular-season matchup, at least 12 games.",
    "unit": "ppg",
    "direction": "high",
    "qualifier": "Verified completed seasons; ≥12 recorded games"
  },
  {
    "key": "season-wins",
    "label": "Most wins in a season",
    "group": "Season",
    "description": "Recorded regular-season wins in a completed season.",
    "unit": "wins",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "season-win-rate",
    "label": "Best season win percentage",
    "group": "Season",
    "description": "Season winning percentage among completed seasons with at least 12 recovered games.",
    "unit": "%",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "season-point-diff",
    "label": "Best season point differential",
    "group": "Season",
    "description": "Total points scored minus points allowed over recovered regular-season games.",
    "unit": "pts",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "season-140-club",
    "label": "Most 140-point games in one season",
    "group": "Season",
    "description": "Number of recovered 140+ point scores in a completed season.",
    "unit": "games",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "rival-wins",
    "label": "Most wins against one rival",
    "group": "Rivalries",
    "description": "Regular-season wins against a single opponent in the recovered ledger.",
    "unit": "wins",
    "direction": "high",
    "qualifier": "At least five head-to-head meetings"
  },
  {
    "key": "rival-games",
    "label": "Most meetings against one rival",
    "group": "Rivalries",
    "description": "Most recorded regular-season meetings with the same opponent.",
    "unit": "games",
    "direction": "high",
    "qualifier": "At least five head-to-head meetings"
  },
  {
    "key": "rival-percentage",
    "label": "Highest rivalry win rate",
    "group": "Rivalries",
    "description": "Most wins as a percentage of games against a single opponent.",
    "unit": "%",
    "direction": "high",
    "qualifier": "At least six head-to-head meetings"
  },
  {
    "key": "rival-margin",
    "label": "Largest cumulative margin versus one rival",
    "group": "Rivalries",
    "description": "Total points scored minus points allowed against one opponent over recorded regular-season meetings.",
    "unit": "pts",
    "direction": "high",
    "qualifier": "At least five head-to-head meetings"
  },
  {
    "key": "rival-scoring",
    "label": "Highest average score against one rival",
    "group": "Rivalries",
    "description": "Average team points scored in meetings with one opponent.",
    "unit": "ppg",
    "direction": "high",
    "qualifier": "At least five head-to-head meetings"
  },
  {
    "key": "seasons-played",
    "label": "Most completed seasons",
    "group": "Final standings",
    "description": "Completed league seasons 2016–2025 with official finishing rank.",
    "unit": "seasons",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "top-three-finishes",
    "label": "Most top-three finishes",
    "group": "Final standings",
    "description": "Official final rank of third or better; includes all league formats.",
    "unit": "finishes",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "top-half-finishes",
    "label": "Most top-half finishes",
    "group": "Final standings",
    "description": "Official finishing rank at or above the halfway mark of the league.",
    "unit": "finishes",
    "direction": "high",
    "qualifier": null
  },
  {
    "key": "average-finish",
    "label": "Best average normalized finish",
    "group": "Final standings",
    "description": "Average official finish percentile normalized to 8- versus 10-team league sizes; requires six completed seasons.",
    "unit": "score / 100",
    "direction": "high",
    "qualifier": "At least six completed seasons"
  },
  {
    "key": "bounceback",
    "label": "Biggest year-over-year finish rebound",
    "group": "Final standings",
    "description": "Largest improvement in normalized final placing between consecutive completed seasons.",
    "unit": "points",
    "direction": "high",
    "qualifier": null
  }
];
