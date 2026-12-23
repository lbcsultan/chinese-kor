"use client";

import { useEffect, useRef } from "react";

/** 옆으로 미는 탭 줄에서 지금 탭(aria-current)이 가려지지 않게 가운데로 */
export function useActiveInView<T extends HTMLElement>(current: string) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const row = ref.current;
    const el = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && el) row.scrollLeft += el.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - el.offsetWidth) / 2;
  }, [current]);
  return ref;
}
