import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { navigate } from "@/lib/navigate";
import { AlertCircle, Home } from "lucide-react";
import { useEffect, useState } from "react";

export default function NotFound() {
  // Entrance hook: `is-ready` lands one frame after mount so a stylesheet can
  // stage the reveal without a flash of the settled layout.
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setIsReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <div className={`min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-neutral-900 to-black${isReady ? " is-ready" : ""}`}>
      <Card className="w-full max-w-lg mx-4 shadow-lg border-0 bg-white/80 backdrop-blur-sm">
        <CardContent className="pt-8 pb-8 text-center">
          <div className="flex justify-center mb-6">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-red-100" />
              <AlertCircle className="relative h-16 w-16 text-red-500" />
            </div>
          </div>

          {/* Frosted light card: the copy has to be dark, white-on-white was unreadable. */}
          <h1 className="text-4xl font-bold text-neutral-900 mb-2">404</h1>

          <h2 className="text-xl font-semibold text-neutral-800 mb-4">
            Page Not Found
          </h2>

          <p className="text-neutral-600 mb-8 leading-relaxed">
            Sorry, the page you are looking for doesn&apos;t exist.
            <br />
            It may have been moved or deleted.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              onClick={() => navigate("/")}
              className="bg-neutral-900 hover:bg-neutral-800 text-white px-6 py-2.5 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg"
            >
              <Home className="w-4 h-4 mr-2" />
              Go Home
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
