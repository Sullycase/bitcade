import "@fontsource/space-grotesk/latin-400.css";
import "@fontsource/space-grotesk/latin-700.css";
import "@fontsource/silkscreen/latin-700.css";
import "./style.css";
export const metadata = {
  title: "Bitcade • Community arcade",
  description: "Build, share and play free browser games.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
