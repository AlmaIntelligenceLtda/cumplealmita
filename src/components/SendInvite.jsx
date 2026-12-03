import { useEffect, useRef, useState } from 'react';
import { api, photoUrl } from '../lib/api.jsx';
import { evPoint } from '../lib/location.js';
import { canvasToBlob, drawInvite, drawRegret, drawReminder, inviteFileName, loadInviteAssets } from '../lib/inviteImage.js';

/**
 * Ventana para enviar por WhatsApp la invitación (o el recordatorio con mapa) con la imagen de Alma.
 * reminder = { days, pending } para el recordatorio de confirmación.
 * regret = true para el mensaje a quienes no vienen (imagen propia o generada, según site.data.regret).
 * - Teléfono: "Compartir" manda imagen + mensaje juntos (eliges el chat en WhatsApp).
 * - Computador: copia la imagen y abre el chat del invitado; solo pegas (Ctrl+V) y envías.
 */
export default function SendInvite({ site, item, text, waUrl, reminder = null, regret = false, onMarked, onClose }) {
  const [state, setState] = useState({ url: '', file: null, error: '' });
  const [msg, setMsg] = useState('');
  const assetsRef = useRef(null);
  const to = item.name;
  const cfg = site.data.regret;
  const kind = regret ? 'regret' : reminder ? 'reminder' : 'invite';
  const title = { invite: '💌 Invitación', reminder: '⏰ Recordatorio', regret: '💛 Mensaje' }[kind];

  useEffect(() => {
    let alive = true;
    let url = '';
    (async () => {
      try {
        let blob;
        if (regret && cfg.image) {
          // Imagen propia subida por el organizador: se envía tal cual
          const r = await fetch(photoUrl(cfg.image));
          if (!r.ok) throw new Error('no se encontró la imagen configurada');
          blob = await r.blob();
        } else {
          assetsRef.current ??= await loadInviteAssets(site.data.cover, reminder ? site.data.event : null);
          const cv = regret
            ? drawRegret(assetsRef.current, to, cfg)
            : reminder
              ? drawReminder(assetsRef.current, site.data.event, to, reminder.days, reminder.pending)
              : drawInvite(assetsRef.current, site.data.event, to);
          blob = await canvasToBlob(cv);
        }
        if (!alive) return;
        url = URL.createObjectURL(blob);
        const prefix = { invite: 'invitacion-alma', reminder: 'recordatorio-alma', regret: 'alma-te-extranara' }[kind];
        const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
        const name = inviteFileName(to, prefix).replace(/\.jpg$/, `.${ext}`);
        setState({ url, file: new File([blob], name, { type: blob.type || 'image/jpeg' }), error: '' });
      } catch (e) {
        if (alive) setState({ url: '', file: null, error: 'No se pudo crear la imagen: ' + e.message });
      }
    })();
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [site.data.cover, site.data.event, cfg?.image, cfg?.title, cfg?.text, regret, to, reminder?.days, reminder?.pending]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const mark = async () => {
    try {
      const { invitation } = await api('invitations', { method: 'POST', body: { id: item.inv.id, sent: true, kind } });
      onMarked(item.inv.id, invitation);
    } catch (e) {
      setMsg('❌ ' + e.message);
    }
  };

  const canShareFiles = !!(state.file && navigator.canShare?.({ files: [state.file], text }));
  const canCopyImage = !!(window.ClipboardItem && navigator.clipboard?.write);

  const share = async () => {
    try {
      await navigator.share({ files: [state.file], text });
      await mark();
      onClose();
    } catch (e) {
      if (e.name !== 'AbortError') setMsg('❌ No se pudo compartir: ' + e.message);
    }
  };

  const openChat = async () => {
    let copied = false;
    if (canCopyImage && state.file) {
      try {
        // El portapapeles solo acepta PNG: convertimos la JPEG
        const png = new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            const c = document.createElement('canvas');
            c.width = img.naturalWidth;
            c.height = img.naturalHeight;
            c.getContext('2d').drawImage(img, 0, 0);
            c.toBlob(resolve, 'image/png');
          };
          img.src = state.url;
        });
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
        copied = true;
      } catch {
        copied = false;
      }
    }
    window.open(waUrl, '_blank', 'noopener');
    setMsg(copied
      ? '📋 Imagen copiada. En el chat de WhatsApp pégala con Ctrl+V (o clic derecho → Pegar); el mensaje se agrega como texto de la foto.'
      : '⬇️ No se pudo copiar la imagen: descárgala abajo y adjúntala en el chat.');
    await mark();
  };

  return (
    <div className="lightbox send-inv" onClick={onClose}>
      <div className="send-inv-box" onClick={(e) => e.stopPropagation()}>
        <button className="lb-close" onClick={onClose} aria-label="Cerrar">✕</button>
        <h3 className="adm-h">{title} para {to}</h3>

        <div className="send-inv-img">
          {state.url ? <img src={state.url} alt={`${title} para ${to}`} /> : <p className="muted">{state.error || 'Preparando la imagen…'}</p>}
        </div>

        {reminder && !evPoint(site.data.event) && <p className="warn small center">⚠️ La fiesta no tiene pin en el mapa (pestaña Ubicación): la imagen saldrá sin mapa.</p>}
        {!site.data.cover && !(regret && cfg.image) && <p className="warn small center">⚠️ Aún no subes la foto de Alma (pestaña Fotos). La imagen saldrá con una torta 🎂.</p>}

        <div className="send-inv-btns">
          {canShareFiles && (
            <button className="btn btn-green" onClick={share} disabled={!state.file}>📲 Compartir imagen + mensaje</button>
          )}
          <button className={`btn ${canShareFiles ? 'btn-ghost' : 'btn-green'}`} onClick={openChat} disabled={!state.file}>
            💬 {canCopyImage ? 'Copiar imagen y abrir chat' : 'Abrir chat'} de {to}
          </button>
          {state.url && <a className="btn btn-small btn-ghost" href={state.url} download={state.file?.name}>⬇️ Descargar imagen</a>}
        </div>
        {canShareFiles && <p className="muted small center">En el teléfono, “Compartir” envía la foto con el mensaje: elige el chat de {to} en WhatsApp.</p>}
        {msg && <p className={`flash-msg ${msg.startsWith('❌') ? 'bad' : ''}`}>{msg}</p>}
      </div>
    </div>
  );
}
