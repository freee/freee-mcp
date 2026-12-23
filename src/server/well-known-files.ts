import type { NextFunction, Request, Response } from 'express';

/**
 * Serves operator-configured domain-verification files under /.well-known/.
 *
 * Verifiers fetch these unauthenticated and compare the body byte-for-byte, so the
 * configured text is sent as is. Paths are looked up verbatim instead of being
 * registered as Express routes, which would also match other letter cases and a
 * trailing slash. Anything not configured falls through to the next handler.
 */
export function createWellKnownFilesHandler(
  files: Record<string, string>,
): (req: Request, res: Response, next: NextFunction) => void {
  const bodies = new Map(Object.entries(files));
  return (req: Request, res: Response, next: NextFunction): void => {
    const body = bodies.get(req.path);
    if (body === undefined) {
      next();
      return;
    }
    res.type('text/plain').send(body);
  };
}
