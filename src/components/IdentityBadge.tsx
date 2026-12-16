interface Props {
  verified: boolean;
}

export function IdentityBadge({ verified }: Props) {
  return verified ? (
    <span className="status status-ok">Identité vérifiée</span>
  ) : (
    <span className="status status-warn">À vérifier</span>
  );
}
