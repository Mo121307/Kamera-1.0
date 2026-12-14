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
      return window.cocoSsd.load({base:'mobilenet_v2'});
    })().catch(fehler => { promise = null; throw fehler; });
    return promise;
  };
})();