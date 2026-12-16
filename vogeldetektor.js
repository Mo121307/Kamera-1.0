/* Lokale Vogel-Lokalisierung mit TensorFlow.js COCO-SSD.
   Lädt erst beim Start der Überwachung; Bilder bleiben im Browser. */
(() => {
  let promise;
  const script = src => new Promise((resolve, reject) => {
    const bereit = src.includes('tf.min.js') ? () => Boolean(window.tf) : () => Boolean(window.cocoSsd);
    const found = [...document.scripts].find(s => s.src === src);
    if (found) {
      if (bereit()) return resolve();
      if (found.dataset.loaded === 'true' || found.dataset.failed === 'true') {
        found.remove();
        return reject(new Error('KI-Bibliothek wurde nicht korrekt geladen'));
      }
      found.addEventListener('load', () => bereit() ? resolve() : reject(new Error('KI-Bibliothek ist unvollständig')), {once:true});
      found.addEventListener('error', () => { found.remove(); reject(new Error('KI-Bibliothek konnte nicht geladen werden')); }, {once:true});
      return;
    }
    const tag = document.createElement('script');
    tag.src = src; tag.async = true;
    tag.onload = () => { tag.dataset.loaded = 'true'; bereit() ? resolve() : reject(new Error('KI-Bibliothek ist unvollständig')); };
    tag.onerror = () => { tag.dataset.failed = 'true'; tag.remove(); reject(new Error('KI-Bibliothek konnte nicht geladen werden')); };
    document.head.append(tag);
  });
  window.ladeVogeldetektor = () => {
    if (promise) return promise;
    promise = (async () => {
      await script('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
      await script('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
      await window.tf.ready();
      try { await window.tf.setBackend('webgl'); } catch (e) {}
      const model = await window.cocoSsd.load({base:'mobilenet_v2'});
      return {
        async detect(image, maxNum = 8, minScore = .2) {
          const width = image.videoWidth || image.naturalWidth || image.width;
          const height = image.videoHeight || image.naturalHeight || image.height;
          const whole = await model.detect(image, maxNum, minScore);
          const bird = whole.filter(item => item.class === 'bird').sort((a,b) => b.score-a.score)[0];
          if (bird && bird.bbox[2] * bird.bbox[3] / (width * height) >= .015) return whole;
          const tileW = width * .68, tileH = height * .68;
          const canvas = document.createElement('canvas');
          canvas.width = 768; canvas.height = Math.round(768 * tileH / tileW);
          const context = canvas.getContext('2d');
          if (!context) return whole;
          const results = [...whole];
          for (const [x, y] of [[0, 0], [width - tileW, 0], [0, height - tileH], [width - tileW, height - tileH], [(width - tileW) / 2, (height - tileH) / 2]]) {
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, x, y, tileW, tileH, 0, 0, canvas.width, canvas.height);
            const found = await model.detect(canvas, maxNum, minScore);
            for (const item of found) {
              const [bx, by, bw, bh] = item.bbox;
              results.push({...item, bbox:[
                x + bx * tileW / canvas.width,
                y + by * tileH / canvas.height,
                bw * tileW / canvas.width,
                bh * tileH / canvas.height
              ]});
            }
          }
          canvas.width = canvas.height = 0;
          return results;
        }
      };
    })().catch(fehler => { promise = null; throw fehler; });
    return promise;
  };
})();