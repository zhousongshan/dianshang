/* 2026-11-12 本地已有实测成片，用于界面演示；不是本次生成结果。 */
window.ProductMixDemoResults = [
  {
    "id": "demo-01",
    "title": "商品展示 · 中文版 01",
    "fileName": "商品展示_中文_01.mp4",
    "url": "./product-video-mix-media/demo-01.mp4",
    "poster": "./product-video-mix-media/demo-01.jpg",
    "duration": 6.83,
    "width": 1080,
    "height": 1920,
    "size": 6068983
  },
  {
    "id": "demo-02",
    "title": "商品细节 · 中文版 02",
    "fileName": "商品细节_中文_02.mp4",
    "url": "./product-video-mix-media/demo-02.mp4",
    "poster": "./product-video-mix-media/demo-02.jpg",
    "duration": 16.4,
    "width": 1080,
    "height": 1920,
    "size": 12991111
  },
  {
    "id": "demo-03",
    "title": "商品展示 · 英文版 01",
    "fileName": "商品展示_英文_01.mp4",
    "url": "./product-video-mix-media/demo-03.mp4",
    "poster": "./product-video-mix-media/demo-03.jpg",
    "duration": 4.83,
    "width": 1080,
    "height": 1920,
    "size": 4415751
  },
  {
    "id": "demo-04",
    "title": "商品细节 · 英文版 02",
    "fileName": "商品细节_英文_02.mp4",
    "url": "./product-video-mix-media/demo-04.mp4",
    "poster": "./product-video-mix-media/demo-04.jpg",
    "duration": 13.57,
    "width": 1080,
    "height": 1920,
    "size": 11357373
  }
];

/* 复用以上 4 条真实文件扩展到 24 条，仅用于查看三页列表的交互。 */
{
  const originals = window.ProductMixDemoResults;
  window.ProductMixDemoResults = Array.from({length: 24}, (_, index) => {
    if (index < originals.length) return originals[index];
    const source = originals[index % originals.length];
    const number = String(index + 1).padStart(2, '0');
    return {
      ...source,
      id: 'demo-' + number,
      title: source.title.replace(/ \d+$/, '') + ' · 演示 ' + number,
      fileName: source.fileName.replace(/_\d+\.mp4$/, '_演示_' + number + '.mp4'),
      demoRepeat: true
    };
  });
}
