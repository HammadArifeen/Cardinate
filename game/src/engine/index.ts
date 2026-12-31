import type { EngineApi } from '../contract/api';
import type { Action, RunState, StepResult } from '../contract/types';
import { clone } from './clone';
import { TIERS } from './balance';
import { CLEANERS } from './cleaners';
import { COMPANIONS, legalTargets } from './companions';
import { IllegalAction, type Ctx } from './ctx';
import { dailyNumber, dailySeed } from './daily';
import * as flow from './flow';
import { MUTATIONS } from './mutations';
import { previewPlace, previewPop } from './preview';
import { gridOf, oozeCap } from './resolve';
import * as stage from './stage';
import { fuseTiles, tileInfo } from './tiles';

function run(c: Ctx, a: Action): void {
  switch (a.t) {
    case 'place': stage.place(c, a.hand, a.cell); break;
    case 'rotate': stage.rotate(c, a.hand); break;
    case 'pop': stage.pop(c, a.at); break;
    case 'toss': stage.toss(c); break;
    case 'ability': stage.ability(c, a.target); break;
    case 'giveUp': stage.giveUp(c); break;
    case 'revive': stage.revive(c); break;
    case 'draftPick': flow.draftPick(c, a.index); break;
    case 'draftSkip': flow.draftSkip(c); break;
    case 'mutationPick': flow.mutationPick(c, a.index); break;
    case 'door': flow.door(c, a.index); break;
    case 'shopBuy': flow.shopBuy(c, a.id, a.deckUid); break;
    case 'shopLeave': flow.shopLeave(c); break;
    case 'shopRerollFree': flow.shopRerollFree(c); break;
    case 'labFuse': flow.labFuse(c, a.a, a.b); break;
    case 'labDab': flow.labPaint(c, a.uid, a.pip, false); break;
    case 'labZing': flow.labPaint(c, a.uid, a.pip, true); break;
    case 'labSkip': flow.labSkip(c); break;
    case 'eventChoose': flow.eventChoose(c, a.id); break;
    case 'eventLeave': flow.eventLeave(c); break;
    case 'endless': flow.endless(c); break;
    case 'finish': flow.finish(c); break;
  }
  if (c.s.phase.t === 'stage' && c.s.stage.status === 'cleared') flow.afterClear(c);
}

export const engine: EngineApi = {
  newRun(cfg) {
    const c = flow.createRun(cfg);
    return { state: c.s, events: c.ev };
  },
  apply(state, action): StepResult {
    const c: Ctx = { s: clone(state), ev: [], charge: 0 };
    try {
      run(c, action);
    } catch (err) {
      if (err instanceof IllegalAction) return { state, events: [], error: err.message };
      throw err;
    }
    return { state: c.s, events: c.ev };
  },
  previewPlace,
  previewPop,
  groups: (state) => gridOf(state).groups(),
  previewFuse: fuseTiles,
  legalTargets,
  stageTarget: stage.stageTarget,
  dailySeed,
  dailyNumber,
  mutations: MUTATIONS,
  companions: COMPANIONS,
  cleaners: CLEANERS,
  tierNames: TIERS.map((t) => t.name),
  tileInfo,
};

export { GRIME_RULES } from './balance';
export { TUTORIAL_CELLS } from './stage';
/** The one rule about chains, for the sheet of any special tile. */
export const oozeRule = (s: RunState): string => (oozeCap(s) === 2 ? 'Each tile can ooze twice in one play.' : `Each tile can ooze ${oozeCap(s)} times in one play.`);
