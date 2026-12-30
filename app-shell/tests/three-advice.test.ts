import { describe, expect, it } from 'vitest';
import { gateFaults, NO_REFIT, threeFaults } from '../src/make/gate.js';
import { THREE_VERSION, threeOnCdn } from '../src/play/three.js';
import { previewOf, previewLoad } from '../src/page/preview.js';

/*
 * What no screen of the look shows of a 3D page (owner 12-22: is 3D guided well?), said as advice with its fix: a view
 * sized once (each screen is played from its own start, so none sees the card change size), and three from a CDN, which
 * tiffin plays as its own build, so the version the agent wrote is not the one that plays.
 */
const scene = (more = '') => `<!doctype html><html><body><canvas id="c"></canvas><script type="module">
import * as THREE from 'three';
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c') }), cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight);
r.setSize(innerWidth, innerHeight);${more}
</script></body></html>`;

describe('3D advice', () => {
  it('a view sized once is told to refit on resize, with the three calls that do it', () => {
    expect(threeFaults(scene()).map((f) => f.code)).toEqual(['NO_REFIT']);
    expect(NO_REFIT).toMatch(/camera\.aspect = w \/ h.*updateProjectionMatrix\(\).*renderer\.setSize\(w, h, false\)/);
    for (const hears of ["\naddEventListener('resize', fit);", '\nnew ResizeObserver(fit).observe(r.domElement);', '\nonresize = fit;'])
      expect(threeFaults(scene(hears))).toEqual([]);
    expect(threeFaults('<canvas></canvas><script>c.getContext("2d")</script>')).toEqual([]);
  });

  it('three from a CDN is told which three plays, and how to import it', () => {
    const page = scene("\naddEventListener('resize', fit);").replace("from 'three'", "from 'https://esm.sh/three@0.160.0'");
    expect(threeOnCdn(page)).toEqual([{ host: 'esm.sh', version: '0.160.0' }]);
    const [f] = threeFaults(page);
    expect(f!.code).toBe('THREE_PINNED');
    expect(f!.says).toContain(`plays with the three.js tiffin serves, ${THREE_VERSION}, not 0.160.0`);
    expect(f!.says).toContain("import from 'three'");
    expect(threeFaults(page.replace('three@0.160.0', `three@${THREE_VERSION}`))[0]!.says).not.toContain(', not ');
  });

  it('three carried whole is told what it costs, and how to leave it out', () => {
    const [f] = threeFaults('<canvas></canvas><script type="module">console.warn("WARNING: Multiple instances of Three.js being imported.")</script>');
    expect(f).toMatchObject({ code: 'THREE_OWN' });
    expect(f!.says).toMatch(/--external:three.*import from 'three'.*newer three\.js/s);
  });

  it('goes with the rest of the static advice at publishing', () => {
    expect(gateFaults(scene()).map((f) => f.code)).toContain('NO_REFIT');
  });

  it('and with what preview_page found', () => {
    const ask = { at: [1.5], touch: [] as [number, number][][] }, { names } = previewLoad(ask);
    const out = { ok: true, outputs: names.map((n) => (n.startsWith('atshot') ? '/9j/' + 'A'.repeat(40) : n === 'geometry' || n === 'voids' ? [] : n === 'errs' || n === 'after' ? [] : null)) };
    expect(previewOf(scene(), [], ask, names, out)!.found).toContain(NO_REFIT);
  });
});
