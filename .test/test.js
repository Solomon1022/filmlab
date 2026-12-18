const { chromium } = require('playwright-core');

(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', err => errors.push('PAGEERROR: ' + err.message));

  const results = [];
  const check = (name, cond, extra) => {
    results.push([name, !!cond]);
    console.log((cond ? 'PASS' : 'FAIL') + '  ' + name + (extra ? '  [' + extra + ']' : ''));
  };

  /* ---- 1. 首页 ---- */
  await page.goto('file:///D:/filmlab/index.html');
  await page.waitForTimeout(1500);
  check('首页导航按钮', await page.locator('[data-action="nav-booth"]').count() >= 1);
  check('首页功能卡', await page.locator('.feat').count() >= 6);

  /* ---- 2. 照片条拼版 ---- */
  await page.click('.tn-nav [data-action="nav-booth"]');
  await page.waitForTimeout(400);
  check('照片条视图打开', await page.locator('#b-setup').isVisible());
  check('布局卡片渲染6个', await page.locator('#layout-cards .layout-card').count() === 6);

  await page.click('#layout-cards .layout-card[data-id="g4"]');
  await page.click('[data-action="source-upload"]');
  await page.waitForTimeout(300);
  check('上传视图打开', await page.locator('#b-upload').isVisible());

  await page.setInputFiles('#file-input', [
    'D:/filmlab/.test/img1.png',
    'D:/filmlab/.test/img2.png',
    'D:/filmlab/.test/img3.png',
  ]);
  await page.waitForTimeout(2500);
  check('缩略图渲染3张', await page.locator('#thumbs .thumb').count() === 3);

  await page.click('#up-done');
  await page.waitForTimeout(1200);
  check('拼版编辑打开', await page.locator('#b-edit').isVisible());

  const stripInfo = await page.evaluate(() => {
    const cv = document.getElementById('stripCanvas');
    if (!cv || !cv.width) return null;
    const ctx = cv.getContext('2d');
    const d = ctx.getImageData(Math.floor(cv.width / 2), Math.floor(cv.height / 2), 1, 1).data;
    return { w: cv.width, h: cv.height, px: Array.from(d) };
  });
  check('照片条canvas渲染', !!stripInfo && stripInfo.w > 100, stripInfo ? stripInfo.w + 'x' + stripInfo.h : '');

  await page.click('[data-action="tab-sticker"]');
  await page.click('[data-action="sticker-cat"][data-id="emoji"]');
  await page.waitForTimeout(200);
  await page.click('[data-action="add-emoji"]');
  await page.waitForTimeout(300);
  check('照片条贴纸添加', await page.locator('#selbar').isVisible());

  const dl1p = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await page.click('[data-action="download"]');
  check('照片条下载PNG', !!await dl1p);

  /* ---- 3. 图片编辑 ---- */
  await page.click('.tn-nav [data-action="nav-editor"]');
  await page.waitForTimeout(400);
  check('编辑视图打开', await page.locator('#view-editor').isVisible());
  check('滤镜卡片渲染24个', await page.locator('#ed-filter-grid .ed-fcard').count() === 24);

  await page.setInputFiles('#ed-file', 'D:/filmlab/.test/img2.png');
  await page.waitForTimeout(2500);
  check('编辑器载入图片', await page.locator('#ed-canvas').isVisible());

  const edInfo = await page.evaluate(() => {
    const cv = document.getElementById('ed-canvas');
    if (!cv || !cv.width) return null;
    return { w: cv.width, h: cv.height };
  });
  check('编辑canvas渲染(拍立得默认)', !!edInfo && edInfo.w > 200, edInfo ? edInfo.w + 'x' + edInfo.h : '');

  await page.click('#ed-filter-grid .ed-fcard[data-id="superia"]');
  await page.waitForTimeout(400);
  check('滤镜1叠加', await page.locator('.ed-stack-item').count() === 1);
  await page.click('#ed-filter-grid .ed-fcard[data-id="gold200"]');
  await page.waitForTimeout(400);
  check('滤镜2叠加', await page.locator('.ed-stack-item').count() === 2);

  await page.click('[data-action="ed-tab-adjust"]');
  const adjSlider = page.locator('input[data-ed-adj="brightness"]');
  await adjSlider.fill('30');
  await page.waitForTimeout(500);
  check('亮度调节生效', await adjSlider.inputValue() === '30');

  await page.click('[data-action="ed-tab-frame"]');
  await page.click('#ed-frame-grid .ed-fcard[data-id="film135"]');
  await page.waitForTimeout(500);
  check('135胶卷相纸选中', await page.locator('#ed-frame-grid .ed-fcard[data-id="film135"]').evaluate(el => el.classList.contains('on')));

  await page.click('#ed-frame-grid .ed-fcard[data-id="polaroid"]');
  await page.waitForTimeout(400);
  check('底部文字输入行显示', await page.locator('#ed-caption-row').isVisible());

  await page.click('[data-action="ed-tab-sticker"]');
  await page.click('[data-action="ed-sticker-cat"][data-id="text"]');
  await page.waitForTimeout(200);
  await page.click('[data-action="ed-add-text"]');
  await page.waitForTimeout(400);
  check('编辑器贴纸添加', await page.locator('#ed-selbar').isVisible());

  const dl2p = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
  await page.click('[data-action="ed-download"]');
  check('编辑器导出PNG', !!await dl2p);

  await page.screenshot({ path: 'D:/filmlab/.test/shot-editor.png' });

  console.log('--- CONSOLE ERRORS (' + errors.length + ') ---');
  errors.forEach(e => console.log('  ' + e.slice(0, 200)));
  const fails = results.filter(([, ok]) => !ok).length;
  console.log('--- SUMMARY: ' + (results.length - fails) + '/' + results.length + ' passed ---');
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('TEST CRASH:', e.message); process.exit(2); });
