import { expect, test } from './fixtures';

const WRAPPER = '#orgStructure';
const LINE = WRAPPER + ' .org-lines path';

test.describe('bagan organisasi: garis relasi', () => {
  test('merender 14 kartu, legenda, dan edge sesuai jabatan', async ({ page }) => {
    await page.goto('/profil/');
    await expect(page.locator('html')).toHaveAttribute('data-content-loaded', 'true');
    await expect(page.locator(WRAPPER)).toHaveAttribute('data-org-lines-version', /^[1-9]\d*$/);
    await expect(page.locator(WRAPPER + ' .team-spotlight-card')).toHaveCount(14);
    await expect(page.locator(WRAPPER + ' .org-lines')).toHaveCount(1);

    const legend = page.locator('.org-legend');
    await expect(legend).toContainText('Garis Komando');
    await expect(legend).toContainText('Garis Koordinasi');
    await expect(legend.locator('.org-legend-line.is-coordination')).toHaveCount(1);

    const command = page.locator(LINE + '[data-edge-type="command"]');
    const coordination = page.locator(LINE + '[data-edge-type="coordination"]');
    await expect(command).toHaveCount(10);
    await expect(coordination).toHaveCount(19);

    const restOpacity = await page.evaluate(() =>
      Array.from(document.querySelectorAll<SVGPathElement>('#orgStructure path[data-edge-type]')).every(
        (path) => parseFloat(getComputedStyle(path).opacity) === 0
      )
    );
    expect(restOpacity).toBe(true);

    const pairs: Array<[string, string, string]> = [
      ['kades', 'sekdes', 'command'],
      ['sekdes', 'kaurKeuangan', 'command'],
      ['kades', 'kadusDawuhan', 'command'],
      ['kasiPelayanan', 'staff', 'command'],
      ['kades', 'kasiPemerintahan', 'coordination'],
      ['kasiKesejahteraan', 'kadusBalong', 'coordination'],
      ['kasiPelayanan', 'staff', 'coordination'],
    ];
    for (const [from, to, type] of pairs) {
      await expect(
        page.locator(`${LINE}[data-from="${from}"][data-to="${to}"][data-edge-type="${type}"]`)
      ).toHaveCount(1);
    }

    const order = await page.evaluate(() => {
      const wrapper = document.querySelector('#orgStructure') as HTMLElement;
      const rows = Array.from(
        wrapper.querySelectorAll<HTMLElement>('.org-row-flex, .org-row-grid')
      );
      const nodeRow = (key: string): number => {
        const card = wrapper.querySelector<HTMLElement>(`[data-org-node="${key}"]`);
        if (!card) return -1;
        const row = card.closest('.org-row-flex, .org-row-grid');
        return row ? rows.indexOf(row as HTMLElement) : -1;
      };
      return {
        kades: nodeRow('kades'),
        sekdes: nodeRow('sekdes'),
        kasi: nodeRow('kasiPelayanan'),
        staff: nodeRow('staff'),
        kaur: nodeRow('kaurKeuangan'),
        kadus: nodeRow('kadusDawuhan'),
      };
    });
    expect(order).toEqual({ kades: 0, sekdes: 1, kasi: 2, staff: 3, kaur: 4, kadus: 5 });
  });

  test('gaya solid vs dashed kontras dan anchor pasangan ganda terpisah', async ({ page }) => {
    await page.goto('/profil/');
    await expect(page.locator('html')).toHaveAttribute('data-content-loaded', 'true');
    await expect(page.locator(WRAPPER)).toHaveAttribute('data-org-lines-version', /^[1-9]\d*$/);

    const styles = await page.evaluate(() => {
      const pick = (type: string) => {
        const path = document.querySelector(
          `#orgStructure path[data-edge-type="${type}"]`
        ) as SVGPathElement;
        const style = getComputedStyle(path);
        return {
          dash: style.strokeDasharray,
          width: parseFloat(style.strokeWidth),
          stroke: style.stroke,
        };
      };
      return { command: pick('command'), coordination: pick('coordination') };
    });

    expect(styles.coordination.dash === 'none' || styles.coordination.dash === '').toBe(false);
    expect(styles.command.dash === 'none' || styles.command.dash === '').toBe(true);
    expect(styles.command.width).toBeGreaterThan(styles.coordination.width);
    expect(styles.command.stroke).not.toBe(styles.coordination.stroke);

    const anchors = await page.evaluate(() => {
      const pick = (type: string) =>
        Number(
          (
            document.querySelector(
              `#orgStructure path[data-edge-type="${type}"][data-from="kasiPelayanan"][data-to="staff"]`
            ) as SVGPathElement
          ).dataset.startX
        );
      return { command: pick('command'), coordination: pick('coordination') };
    });
    expect(Math.abs(anchors.command - anchors.coordination)).toBeGreaterThanOrEqual(4);
  });

  test('rail bus kiri/kanan rapi, kontras, dan di dalam overlay', async ({ page }) => {
    await page.goto('/profil/');
    await expect(page.locator('html')).toHaveAttribute('data-content-loaded', 'true');
    await expect(page.locator(WRAPPER)).toHaveAttribute('data-org-lines-version', /^[1-9]\d*$/);

    const report = await page.evaluate(() => {
      const wrapper = document.querySelector('#orgStructure') as HTMLElement;
      const allPaths = Array.from(wrapper.querySelectorAll<SVGPathElement>('.org-lines path'));
      const edgePaths = allPaths.filter((path) => path.dataset.edgeType);
      const trunks = allPaths.filter((path) => path.classList.contains('org-line--trunk'));
      const width = wrapper.clientWidth;
      const height = wrapper.clientHeight;

      const rails: Record<string, Set<number>> = { left: new Set(), right: new Set() };
      const bus: Record<string, Array<{ type: string; y: number }>> = {};
      let outside = 0;
      const invalid: string[] = [];

      allPaths.forEach((path) => {
        const box = path.getBBox();
        if (
          box.x < -1 ||
          box.y < -1 ||
          box.x + box.width > width + 1 ||
          box.y + box.height > height + 1
        ) {
          outside += 1;
        }
        if (!path.getAttribute('d')) {
          invalid.push(path.dataset.from + '->' + path.dataset.to);
        }
      });

      edgePaths.forEach((path) => {
        const side = path.dataset.railSide;
        if (!side) return;
        rails[side].add(Number(path.dataset.railX));

        const segments: Array<[string, string]> = [
          [path.dataset.exitGap || '', path.dataset.exitY || ''],
          [path.dataset.entryGap || '', path.dataset.entryY || ''],
        ];
        segments.forEach(([gap, y]) => {
          (bus[gap] = bus[gap] || []).push({
            type: path.dataset.edgeType || '',
            y: Number(y),
          });
        });
      });

      const busOverlap: string[] = [];
      const sameTypeMismatch: string[] = [];
      const uniqueY = (items: Array<{ type: string; y: number }>, type: string) =>
        Array.from(new Set(items.filter((item) => item.type === type).map((item) => item.y.toFixed(1))));

      Object.entries(bus).forEach(([gap, items]) => {
        const solid = uniqueY(items, 'command');
        const dashed = uniqueY(items, 'coordination');
        if (solid.length > 1) sameTypeMismatch.push(gap + ':solid');
        if (dashed.length > 1) sameTypeMismatch.push(gap + ':dashed');
        if (solid.length && dashed.length && Math.abs(Number(solid[0]) - Number(dashed[0])) < 3) {
          busOverlap.push(gap);
        }
      });

      return {
        outside,
        invalid,
        edgeCount: edgePaths.length,
        trunkCount: trunks.length,
        trunkSides: trunks.map((path) => path.dataset.railSide).sort(),
        leftRails: Array.from(rails.left),
        rightRails: Array.from(rails.right),
        busOverlap,
        sameTypeMismatch,
        width,
      };
    });

    expect(report.invalid).toEqual([]);
    expect(report.outside).toBe(0);
    expect(report.edgeCount).toBe(29);
    expect(report.trunkCount).toBe(2);
    expect(report.trunkSides).toEqual(['left', 'right']);
    expect(report.leftRails).toHaveLength(1);
    expect(report.rightRails).toHaveLength(1);
    expect(report.leftRails[0]).toBeLessThan(report.width / 2);
    expect(report.rightRails[0]).toBeGreaterThan(report.width / 2);
    expect(report.busOverlap).toEqual([]);
    expect(report.sameTypeMismatch).toEqual([]);
  });
  test('redraw resize, hover/fokus desktop, dan nonaktif di mobile', async ({ page }) => {
    await page.goto('/profil/');
    await expect(page.locator('html')).toHaveAttribute('data-content-loaded', 'true');
    await expect(page.locator(WRAPPER)).toHaveAttribute('data-org-lines-version', /^[1-9]\d*$/);

    const wrapper = page.locator(WRAPPER);
    const before = await wrapper.getAttribute('data-org-lines-version');
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.waitForFunction(
      (previous) => {
        const node = document.querySelector('#orgStructure') as HTMLElement | null;
        return node && node.dataset.orgLinesVersion !== previous;
      },
      before
    );

    await expect(page.locator(LINE + '[data-edge-type]')).toHaveCount(29);
    const after = await wrapper.getAttribute('data-org-lines-version');
    expect(Number(after)).toBeGreaterThan(Number(before));

    const bounds = await page.evaluate(() => {
      const node = document.querySelector('#orgStructure') as HTMLElement;
      const svg = node.querySelector('.org-lines') as SVGSVGElement;
      return {
        svgWidth: Number(svg.getAttribute('width')),
        svgHeight: Number(svg.getAttribute('height')),
        clientWidth: node.clientWidth,
        clientHeight: node.clientHeight,
      };
    });
    expect(Math.abs(bounds.svgWidth - bounds.clientWidth)).toBeLessThanOrEqual(1);
    expect(Math.abs(bounds.svgHeight - bounds.clientHeight)).toBeLessThanOrEqual(1);

    await page.locator('[data-org-node="kades"]').hover();
    await expect(page.locator(LINE + '.is-related')).not.toHaveCount(0);
    await page.waitForTimeout(700);
    await expect(page.locator(LINE + '.is-related')).not.toHaveCount(0);

    const hoverState = await page.evaluate(() => {
      const node = document.querySelector('#orgStructure') as HTMLElement;
      const svg = node.querySelector('.org-lines') as SVGSVGElement;
      const paths = Array.from(svg.querySelectorAll<SVGPathElement>('path'));
      const related = paths.filter((path) => path.classList.contains('is-related'));
      const width = node.clientWidth;
      const widthOf = (type: string) =>
        Math.max(
          0,
          ...related
            .filter((path) => path.dataset.edgeType === type || path.classList.contains('org-line--' + type))
            .map((path) => parseFloat(getComputedStyle(path).strokeWidth))
        );
      const railFocus = related.filter((path) => path.dataset.railFocus === 'true');
      const trunks = Array.from(svg.querySelectorAll<SVGPathElement>('.org-line--trunk'));
      const outside = railFocus.filter((path) => {
        const box = path.getBBox();
        return box.x < -1 || box.y < -1 || box.x + box.width > width + 1;
      }).length;

      return {
        related: related.length,
        hasRelated: svg.classList.contains('has-related'),
        commandWidth: widthOf('command'),
        coordinationWidth: widthOf('coordination'),
        railFocus: railFocus.length,
        railSides: railFocus.map((path) => path.dataset.railSide).sort(),
        outside,
        trunkVisible: trunks.filter((path) => parseFloat(getComputedStyle(path).opacity) > 0).length,
      };
    });

    expect(hoverState.hasRelated).toBe(true);
    expect(hoverState.related).toBeGreaterThan(0);
    expect(hoverState.commandWidth).toBeGreaterThanOrEqual(4.5);
    expect(hoverState.coordinationWidth).toBeGreaterThanOrEqual(3.5);
    expect(hoverState.railFocus).toBeGreaterThanOrEqual(2);
    expect(hoverState.railSides).toEqual(['left', 'right']);
    expect(hoverState.outside).toBe(0);
    expect(hoverState.trunkVisible).toBe(0);

    const cardState = await page.evaluate(() => {
      const node = document.querySelector('#orgStructure') as HTMLElement;
      const hovered = node.querySelector<HTMLElement>('[data-org-node="kades"]')!;
      const related = node.querySelectorAll('.team-spotlight-card.is-org-related').length;
      const dimmed = node.querySelectorAll('.team-spotlight-card.is-org-dimmed').length;
      return {
        related,
        dimmed,
        hoveredRelated: hovered.classList.contains('is-org-related'),
        hoveredDimmed: hovered.classList.contains('is-org-dimmed'),
        scale: getComputedStyle(hovered).transform,
      };
    });
    expect(cardState.related).toBeGreaterThan(0);
    expect(cardState.dimmed).toBeGreaterThan(0);
    expect(cardState.hoveredRelated).toBe(true);
    expect(cardState.hoveredDimmed).toBe(false);
    expect(cardState.scale === 'none' || cardState.scale === 'matrix(1, 0, 0, 1, 0, 0)').toBe(true);

    await page.mouse.move(2, 2);
    await expect(page.locator(LINE + '.is-related')).toHaveCount(0);
    await expect(page.locator(LINE + '[data-rail-focus]')).toHaveCount(0);

    await page.locator('[data-org-node="kasiPelayanan"]').focus();
    await expect(page.locator(LINE + '.is-related')).not.toHaveCount(0);
    await page.waitForTimeout(500);
    await expect(page.locator(LINE + '.is-related')).not.toHaveCount(0);
    await expect(page.locator(LINE + '[data-rail-focus]')).not.toHaveCount(0);

    await page.evaluate(() => {
      const active = document.activeElement;
      if (active instanceof HTMLElement) active.blur();
    });
    await expect(page.locator(LINE + '.is-related')).toHaveCount(0);

    const desktopVersion = await wrapper.getAttribute('data-org-lines-version');
    await page.setViewportSize({ width: 360, height: 800 });
    await page.waitForFunction(
      (previous) => {
        const node = document.querySelector('#orgStructure') as HTMLElement | null;
        return node && node.dataset.orgLinesVersion !== previous;
      },
      desktopVersion
    );

    await expect(page.locator(WRAPPER + ' .org-lines')).toHaveCSS('display', 'none');
    await expect(page.locator('.org-legend')).toHaveCSS('display', 'none');
    await expect(page.locator('[data-org-node="kades"]')).toHaveCSS('cursor', 'default');

    await page.locator('[data-org-node="kades"]').hover();
    await page.waitForTimeout(300);
    await expect(page.locator(LINE + '.is-related')).toHaveCount(0);
    await expect(page.locator(LINE + '[data-rail-focus]')).toHaveCount(0);
    await expect(page.locator('.team-spotlight-card.is-org-dimmed')).toHaveCount(0);
    await expect(page.locator('.team-spotlight-card.is-org-related')).toHaveCount(0);

    await page.locator('[data-org-node="kasiPelayanan"]').focus();
    await page.waitForTimeout(200);
    await expect(page.locator(LINE + '.is-related')).toHaveCount(0);
    await expect(page.locator('.team-spotlight-card.is-org-dimmed')).toHaveCount(0);
  });
});
