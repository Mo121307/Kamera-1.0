/* Lokale Vogel-Lokalisierung mit TensorFlow.js COCO-SSD.
   Lädt erst beim Start der Überwachung; Bilder bleiben im Browser. */
(() => {
  let promise;
  const script = src => new Promise((resolve, reject) => {
    const found = [...document.scripts].find(s => s.src === src);
    if (found) { if (window.tf && window.cocoSsd) resolve(); else { found.addEventListener('load', resolve, {once:true}); found.addEventListener('error', reject, {once:true}); } return; }
    const tag = document.createElement('script');
    tag.src = src; tag.async = true;
    tag.onload = resolve; tag.onerror = () => reject(new Error('KI-Bibliothek konnte nicht geladen werden'));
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