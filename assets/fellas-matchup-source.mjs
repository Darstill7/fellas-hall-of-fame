// Compatibility entry point; all matchup access goes through the shared hub.
import {loadLeagueData} from './league-data.mjs';
export function loadCentralMatchups(){return loadLeagueData('matchups')}
