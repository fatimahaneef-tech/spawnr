import { Link } from "react-router";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 text-center">
      <p className="font-mono text-sm text-primary">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-1 text-sm text-muted-foreground">This route doesn't exist in the Spawnr console.</p>
      <Button asChild className="mt-6 min-h-11">
        <Link to="/">Back to overview</Link>
      </Button>
    </div>
  );
}
