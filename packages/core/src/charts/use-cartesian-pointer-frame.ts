import { useCallback, useEffect, useRef } from "preact/hooks";

/**
 * Coalesces pointer samples onto one animation frame.
 * `cancel` drops the pending sample so a later frame cannot reopen it.
 */
export const useCartesianPointerFrame = <TArgs extends readonly unknown[]>(
  handler: (...args: TArgs) => void,
): { schedule: (...args: TArgs) => void; cancel: () => void } => {
  const pending = useRef<TArgs | null>(null);
  const frame = useRef<number | null>(null);
  const generation = useRef(0);
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  const cancel = useCallback(() => {
    generation.current += 1;
    pending.current = null;
    if (frame.current != null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(frame.current);
    }
    frame.current = null;
  }, []);

  const schedule = useCallback((...args: TArgs) => {
    pending.current = args;
    if (frame.current != null) {
      return;
    }
    const scheduledGeneration = generation.current;
    const flush = () => {
      frame.current = null;
      if (scheduledGeneration !== generation.current) {
        return;
      }
      const next = pending.current;
      pending.current = null;
      if (next) {
        handlerRef.current(...next);
      }
    };
    const request = globalThis.requestAnimationFrame;
    if (typeof request !== "function") {
      flush();
      return;
    }
    let invoked = false;
    const id = request(() => {
      invoked = true;
      flush();
    });
    if (!invoked) {
      frame.current = id;
    }
  }, []);

  useEffect(() => cancel, [cancel]);

  return { schedule, cancel };
};
