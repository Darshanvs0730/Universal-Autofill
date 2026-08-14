/**
 * Bounded, user-initiated traversal for lazy and virtualized forms. It never
 * fills fields itself; it only gives the application a chance to mount them.
 */
export async function traverseDocumentForFields(doc: Document = document): Promise<void> {
  const root = doc.scrollingElement ?? doc.documentElement;
  const view = doc.defaultView ?? window;
  const initialTop = root.scrollTop;
  const step = Math.max(view.innerHeight * 0.8, 320);
  let stablePasses = 0;
  let previousHeight = -1;

  for (let pass = 0; pass < 60 && stablePasses < 2; pass += 1) {
    const before = root.scrollTop;
    root.scrollTo?.({ top: Math.min(before + step, root.scrollHeight), behavior: 'instant' as ScrollBehavior });
    // A short yield is enough for IntersectionObserver and most framework
    // render queues, while the cap prevents an unbounded scan on long pages.
    await new Promise<void>((resolve) => view.setTimeout(resolve, 50));

    const atEnd = root.scrollTop + root.clientHeight >= root.scrollHeight - 2;
    if (atEnd && root.scrollHeight === previousHeight) stablePasses += 1;
    else stablePasses = 0;
    previousHeight = root.scrollHeight;
  }

  root.scrollTo?.({ top: initialTop, behavior: 'instant' as ScrollBehavior });
}
