type Props = {
  title?: string;
  children: React.ReactNode;
  className?: string;
};

export function GlassCard({ title, children, className = '' }: Props) {
  return (
    <section className={`glass ${className}`} style={{ padding: 20 }}>
      {title ? <h3 style={{ marginTop: 0, marginBottom: 14, fontSize: 16 }}>{title}</h3> : null}
      {children}
    </section>
  );
}
