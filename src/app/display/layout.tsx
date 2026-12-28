export default function DisplayLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Keep this stylesheet standalone so legacy WebViews can parse the player baseline. */}
      {/* eslint-disable-next-line @next/next/no-css-tags */}
      <link rel="stylesheet" href="/display-fallback.css" precedence="default" />
      {children}
    </>
  )
}
