-- Shared league history database; SQLite reference implementation, no league-specific constants.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS league_family(
 family_id TEXT PRIMARY KEY, provider TEXT NOT NULL, root_provider_league_id TEXT NOT NULL,
 UNIQUE(provider,root_provider_league_id));
CREATE TABLE IF NOT EXISTS season(
 season_id TEXT PRIMARY KEY, family_id TEXT NOT NULL REFERENCES league_family,
 provider TEXT NOT NULL, provider_league_id TEXT NOT NULL, year INTEGER NOT NULL,
 predecessor_provider_id TEXT, status TEXT NOT NULL, settings_json TEXT NOT NULL,
 UNIQUE(provider,provider_league_id));
CREATE TABLE IF NOT EXISTS source_receipt(
 receipt_id TEXT PRIMARY KEY, season_id TEXT REFERENCES season, endpoint TEXT NOT NULL,
 observed_at TEXT NOT NULL, sha256 TEXT NOT NULL, payload_json TEXT NOT NULL,
 UNIQUE(season_id,endpoint,sha256));
CREATE TABLE IF NOT EXISTS coverage(
 season_id TEXT NOT NULL REFERENCES season, resource TEXT NOT NULL, period TEXT NOT NULL,
 receipt_id TEXT REFERENCES source_receipt, status TEXT NOT NULL CHECK(status IN ('observed','missing','failed','unsupported','not_due')),
 PRIMARY KEY(season_id,resource,period));
CREATE TABLE IF NOT EXISTS roster(
 season_id TEXT NOT NULL REFERENCES season, roster_id TEXT NOT NULL, owner_provider_id TEXT,
 source_receipt_id TEXT NOT NULL REFERENCES source_receipt,
 PRIMARY KEY(season_id,roster_id));
CREATE TABLE IF NOT EXISTS participant(
 provider TEXT NOT NULL, provider_user_id TEXT NOT NULL, display_name TEXT,
 PRIMARY KEY(provider,provider_user_id));
CREATE TABLE IF NOT EXISTS manager_identity(
 season_id TEXT NOT NULL, roster_id TEXT NOT NULL, identity_version INTEGER NOT NULL,
 canonical_manager_id TEXT NOT NULL, evidence TEXT NOT NULL,
 PRIMARY KEY(season_id,roster_id,identity_version),
 FOREIGN KEY(season_id,roster_id) REFERENCES roster);
CREATE TABLE IF NOT EXISTS matchup_team(
 season_id TEXT NOT NULL, week INTEGER NOT NULL, roster_id TEXT NOT NULL,
 provider_matchup_id TEXT, points REAL, custom_points REAL,
 source_receipt_id TEXT NOT NULL REFERENCES source_receipt,
 PRIMARY KEY(season_id,week,roster_id),
 FOREIGN KEY(season_id,roster_id) REFERENCES roster);
CREATE TABLE IF NOT EXISTS matchup_player(
 season_id TEXT NOT NULL, week INTEGER NOT NULL, roster_id TEXT NOT NULL, player_id TEXT NOT NULL,
 starter_slot INTEGER, points REAL, source_receipt_id TEXT NOT NULL REFERENCES source_receipt,
 PRIMARY KEY(season_id,week,roster_id,player_id),
 FOREIGN KEY(season_id,week,roster_id) REFERENCES matchup_team);
CREATE TABLE IF NOT EXISTS bracket_game(
 season_id TEXT NOT NULL REFERENCES season, bracket TEXT NOT NULL, provider_game_id TEXT NOT NULL,
 round INTEGER NOT NULL, placement INTEGER, roster_a TEXT, roster_b TEXT, winner TEXT, loser TEXT,
 source_receipt_id TEXT NOT NULL REFERENCES source_receipt,
 PRIMARY KEY(season_id,bracket,provider_game_id));
CREATE TABLE IF NOT EXISTS league_transaction(
 season_id TEXT NOT NULL REFERENCES season, transaction_id TEXT NOT NULL, type TEXT NOT NULL,
 status TEXT NOT NULL, completed_at_ms INTEGER, provider_period INTEGER,
 source_receipt_id TEXT NOT NULL REFERENCES source_receipt,
 PRIMARY KEY(season_id,transaction_id));
CREATE TABLE IF NOT EXISTS transaction_asset(
 season_id TEXT NOT NULL, transaction_id TEXT NOT NULL, asset_key TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('player','faab','pick')), player_id TEXT, from_roster_id TEXT, to_roster_id TEXT,
 amount INTEGER, pick_year INTEGER, pick_round INTEGER, original_roster_id TEXT,
 PRIMARY KEY(season_id,transaction_id,asset_key),
 FOREIGN KEY(season_id,transaction_id) REFERENCES league_transaction);
CREATE TABLE IF NOT EXISTS draft(
 season_id TEXT NOT NULL REFERENCES season, draft_id TEXT NOT NULL, status TEXT NOT NULL,
 source_receipt_id TEXT NOT NULL REFERENCES source_receipt, PRIMARY KEY(season_id,draft_id));
CREATE TABLE IF NOT EXISTS draft_pick(
 season_id TEXT NOT NULL, draft_id TEXT NOT NULL, pick_no INTEGER NOT NULL, round INTEGER,
 roster_id TEXT, player_id TEXT, is_keeper INTEGER, source_receipt_id TEXT NOT NULL REFERENCES source_receipt,
 PRIMARY KEY(season_id,draft_id,pick_no), FOREIGN KEY(season_id,draft_id) REFERENCES draft);
CREATE TABLE IF NOT EXISTS roster_snapshot(
 season_id TEXT NOT NULL, observed_at TEXT NOT NULL, roster_id TEXT NOT NULL, player_id TEXT NOT NULL,
 source_receipt_id TEXT NOT NULL REFERENCES source_receipt, PRIMARY KEY(season_id,observed_at,roster_id,player_id),
 FOREIGN KEY(season_id,roster_id) REFERENCES roster);
CREATE TABLE IF NOT EXISTS league_rule(
 season_id TEXT NOT NULL REFERENCES season, rule_key TEXT NOT NULL, rule_version INTEGER NOT NULL,
 value_json TEXT NOT NULL, evidence TEXT NOT NULL, PRIMARY KEY(season_id,rule_key,rule_version));
CREATE TABLE IF NOT EXISTS correction(
 correction_id TEXT PRIMARY KEY, season_id TEXT NOT NULL REFERENCES season, entity_key TEXT NOT NULL,
 previous_receipt_id TEXT REFERENCES source_receipt, replacement_receipt_id TEXT REFERENCES source_receipt,
 explanation TEXT NOT NULL, approved_at TEXT);
CREATE TABLE IF NOT EXISTS derived_release(
 release_id TEXT PRIMARY KEY, family_id TEXT NOT NULL REFERENCES league_family,
 input_manifest_sha256 TEXT NOT NULL, formula_version TEXT NOT NULL, status TEXT NOT NULL
 CHECK(status IN ('staged','validated','published','rejected')), created_at TEXT NOT NULL);
CREATE VIEW IF NOT EXISTS legitimate_trade AS
 SELECT t.* FROM league_transaction t WHERE t.type='trade' AND t.status='complete'
 AND EXISTS(SELECT 1 FROM transaction_asset a WHERE a.season_id=t.season_id AND a.transaction_id=t.transaction_id AND a.kind IN ('player','pick'));
