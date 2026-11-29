/** Aviso de copyright / marca registrada de la temática (Plim Plim®), configurable por el organizador. */
function Linkify({ text }) {
  return text.split(/(https?:\/\/\S+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} className="link" href={part} target="_blank" rel="noreferrer noopener">{part}</a>
    ) : (
      part
    )
  );
}

export default function ThemeCredits({ theme, className = 'legal' }) {
  if (!theme) return null;
  const site = theme.website?.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return (
    <div className={className}>
      <p>
        <b>Plim Plim®</b>
        {theme.owner && <> © {theme.owner}. Todos los derechos reservados.</>}
        {theme.website && (
          <> Sitio oficial: <a className="link" href={theme.website} target="_blank" rel="noreferrer noopener">{site}</a></>
        )}
      </p>
      {theme.attribution && <p>{theme.attribution}</p>}
      {theme.credits && (
        <p>
          <b>Créditos y fuentes:</b> <Linkify text={theme.credits} />
        </p>
      )}
    </div>
  );
}
