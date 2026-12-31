/** Goo skins and the shop. Prices always come from the store; nothing here pretends to be on sale. */
import { useState } from 'preact/hooks';
import type { ProductId } from '../../contract/api';
import type { Tile, TileKind, Pip } from '../../contract/types';
import { SKINS, WORLDS, type GooSkin } from '../../contract/theme';
import { GooBlob, Icon, TileView } from '../../art';
import { meta } from '../../meta';
import { PRODUCT_GRANTS } from '../../meta/economy';
import { audio } from '../../audio';
import { platform } from '../../platform';
import { fmt, go, routeArg, tap, toast } from '../store';
import { Btn, Tabs, TopBar } from '../kit';
import { Wallet, celebrate, fly, me, open, price, rewardText, skinOf } from './shared';

const tile = (uid: number, pips: string, kind: TileKind = 'plain'): Tile => ({ uid, pips: [...pips].map(Number) as Pip[], lit: [], kind, dirs: [] });
const SAMPLE = tile(-1, '110121011'), SIDE_A = tile(-2, '010110010'), SIDE_B = tile(-3, '001011110');

/* ---------- money ---------- */
export const priceOf = (id: ProductId) => platform.iap.price(id);
export async function buyProduct(id: ProductId) {
  const r = await platform.iap.buy(id);
  if (r === 'cancelled') return;
  if (r === 'failed') { audio.ui('deny'); toast('The store said no. You were not charged', 'info'); return; }
  meta.grant(id);
  audio.ui('buy'); platform.haptic('success'); platform.track('purchase', { id });
  const main = PRODUCT_GRANTS[id].find((g) => g.kind === 'pearls');
  if (main) { fly({ x: innerWidth / 2, y: innerHeight * .6 }, 'pearl', 12, 'pearls'); toast(`+${rewardText(main)}`, 'pearl'); }
  else toast(id === 'pass' ? 'Premium is open' : 'Ads are gone for good', 'check');
}
export async function restorePurchases() {
  toast('Asking the store', 'shop');
  const got = await platform.iap.restore();
  got.filter((id) => !me().purchases.includes(id)).forEach((id) => meta.grant(id));
  toast(got.length ? 'Your purchases are back' : 'Nothing to restore on this account', got.length ? 'check' : 'info');
}

/* ---------- skins ---------- */
function status(s: GooSkin) {
  const p = me(), owned = p.skins.includes(s.id) || s.id === 'classic', cost = meta.skinPrice(s.id);
  return { owned, on: p.skin === s.id, cost };
}
/** Two of the pass skins sit on the premium side; say which tier. */
function passSpot(id: string) {
  for (const t of meta.passTiers) { if (t.free?.kind === 'skin' && t.free.id === id) return `free tier ${t.tier}`; if (t.premium?.kind === 'skin' && t.premium.id === id) return `premium tier ${t.tier}`; }
  return 'some seasons';
}
function SkinTab() {
  const [id, pick] = useState(me().skin), [splash, bump] = useState(0);
  const s = skinOf(id), st = status(s), c = price(st.cost), short = c.n - c.have;
  const choose = (n: string) => { pick(n); bump(splash + 1); };
  const buy = () => { if (meta.buySkin(id)) { audio.ui('buy'); celebrate({ kind: 'skin', id }); } else { audio.ui('deny'); platform.haptic('warning'); } };
  return (
    <>
      <section class="h-sample" key={splash}>
        <div class="h-sample-a"><TileView tile={SIDE_A} size={118} world={1} skin={s} /></div>
        <div class="h-sample-b"><TileView tile={SIDE_B} size={118} world={2} skin={s} /></div>
        <div class="h-sample-main"><TileView tile={SAMPLE} size={204} world={0} skin={s} /></div>
      </section>
      <div class="center h-skin-name">
        <h2>{s.name}</h2>
        <p>{st.on ? 'You are wearing this.' : st.owned ? 'Yours. Ready when you are.' : st.cost.pass ? `On the Splat Pass, ${passSpot(id)}.` : s.id === 'classic' ? 'Changes with every room.' : `${fmt(c.n)} ${c.unit}, yours for good.`}</p>
      </div>
      <div class="h-swatches" role="radiogroup" aria-label="Goo skins">
        {SKINS.map((k) => {
          const q = status(k);
          return (
            <button type="button" role="radio" aria-checked={k.id === id} aria-label={`${k.name}${q.on ? ', wearing' : q.owned ? ', owned' : ', not owned'}`} key={k.id} class={`h-swatch tap ${k.id === id ? 'sel' : ''}`} onClick={tap(() => choose(k.id))}>
              <GooBlob size={62} color={k.goo ?? WORLDS[0].goo} mood={q.on ? 'happy' : 'idle'} />
              {q.on ? <b><Icon name="check" size={14} /></b> : !q.owned && <b class="lock"><Icon name="lock" size={13} /></b>}
            </button>
          );
        })}
      </div>
      <footer class="h-foot">
        {st.on ? <Btn wide size="big" disabled>Wearing it</Btn>
          : st.owned ? <Btn wide size="big" onClick={() => { meta.setSkin(id); audio.ui('unlock'); platform.haptic('success'); }}>Wear {s.name}</Btn>
          : st.cost.pass ? (open('pass') ? <Btn wide size="big" onClick={() => go('pass')}>Go to the Splat Pass</Btn> : <Btn wide size="big" disabled sub={`The pass opens at level ${meta.featureLevel('pass')}`}>Not yet</Btn>)
          : short > 0 ? (c.unit === 'pearls' ? <Btn wide size="big" icon="pearl" onClick={() => go('skins', 'shop')} sub={`You need ${fmt(short)} more`}>Get pearls</Btn> : <Btn wide size="big" icon={c.icon} disabled sub={`${fmt(short)} more to go`}>{fmt(c.n)}</Btn>)
          : <Btn wide size="big" icon={c.icon} sound="buy" onClick={buy}>Buy for {fmt(c.n)}</Btn>}
      </footer>
    </>
  );
}

/* ---------- shop ---------- */
const Price = ({ id }: { id: ProductId }) => { const p = priceOf(id); return <span class="h-price">{p ?? 'Closed'}</span>; };
const PACKS: { id: ProductId; name: string; heap: number[][] }[] = [
  { id: 'pearls_s', name: 'Handful', heap: [[0, 0, 30], [22, 6, 24]] },
  { id: 'pearls_m', name: 'Jarful', heap: [[-20, 8, 30], [18, 8, 32], [0, -14, 32]] },
  { id: 'pearls_l', name: 'Bathful', heap: [[-34, 12, 32], [-2, 14, 36], [32, 12, 32], [-18, -12, 34], [16, -14, 36], [0, -36, 32]] },
];
function ShopTab() {
  const p = me(), shut = !priceOf('pearls_s'), starter = PRODUCT_GRANTS.starter;
  const buy = (id: ProductId) => tap(() => void buyProduct(id), 'buy');
  return (
    <div class="h-shop">
      {shut && <p class="h-notice"><Icon name="info" size={22} />Store unavailable right now. Check your connection and come back.</p>}
      {!p.purchases.includes('starter') && (
        <button type="button" class="h-starter" disabled={shut} onClick={buy('starter')}>
          <span class="h-starter-art"><GooBlob size={128} color={skinOf('candy').goo} mood="happy" /></span>
          <span class="h-starter-text"><h2>Starter bundle</h2>{starter.map((r) => <span key={r.kind}>{rewardText(r)}</span>)}<span>No more ads</span></span>
          <Price id="starter" />
        </button>
      )}
      <div class="h-packs">
        {PACKS.map((k) => {
          const r = PRODUCT_GRANTS[k.id][0];
          return (
            <button type="button" key={k.id} class={`h-pack ${k.id}`} disabled={shut} aria-label={`${k.name}, ${rewardText(r)}, ${priceOf(k.id) ?? 'unavailable'}`} onClick={buy(k.id)}>
              <span class="h-heap">{k.heap.map(([x, y, s], i) => <i key={i} style={{ transform: `translate(${x}px,${y}px)` }}><Icon name="pearl" size={s} /></i>)}</span>
              <strong class="num">{'n' in r ? r.n : ''}</strong><span>{k.name}</span><Price id={k.id} />
            </button>
          );
        })}
      </div>
      {p.noAds ? <p class="h-notice ok"><Icon name="check" size={22} />Ads between runs are off. Thank you.</p> : (
        <button type="button" class="h-noads" disabled={shut} onClick={buy('noads')}>
          <Icon name="ad" size={44} /><span class="grow"><h2>No more ads</h2><span>Turns off ads between runs, forever. Any purchase here does the same.</span></span><Price id="noads" />
        </button>
      )}
      <p class="h-fine">Pearls buy looks and two odd Oozlings. Everything that helps you win can be earned by playing.</p>
      <button type="button" class="h-textbtn" onClick={tap(() => void restorePurchases())}>Restore purchases</button>
    </div>
  );
}
export function Skins() {
  const [tab, set] = useState<'goo' | 'shop'>(routeArg.value === 'shop' ? 'shop' : 'goo');
  // `go('skins','shop')` while already here only changes the argument.
  if (routeArg.value === 'shop' && tab !== 'shop') { routeArg.value = null; set('shop'); }
  return (
    <main class={`screen enter h-skins ${tab}`}>
      <TopBar title={tab === 'goo' ? 'Goo' : 'Shop'} onBack={() => go('home')} right={<Wallet shop={false} />} />
      <Tabs value={tab} options={[{ id: 'goo', label: 'Goo skins' }, { id: 'shop', label: 'Shop' }]} onChange={(t) => { routeArg.value = null; set(t); }} />
      {tab === 'goo' ? <SkinTab /> : <ShopTab />}
    </main>
  );
}
