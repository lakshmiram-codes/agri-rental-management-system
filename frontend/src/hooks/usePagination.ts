import { useMemo, useState, useEffect } from 'react';
import { DEFAULT_PAGE_SIZE } from '@/utils/constants';

export interface UsePaginationResult<T> {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  paginatedItems: T[];
  startIndex: number;
  endIndex: number;
  setPage: (page: number) => void;
  nextPage: () => void;
  previousPage: () => void;
  resetPage: () => void;
}

export function usePagination<T>(
  items: T[],
  pageSize: number = DEFAULT_PAGE_SIZE
): UsePaginationResult<T> {
  const safePageSize = pageSize > 0 ? pageSize : DEFAULT_PAGE_SIZE;
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const setPage = (page: number) => {
    const clamped = Math.min(Math.max(1, page), totalPages);
    setCurrentPage(clamped);
  };

  const nextPage = () => setPage(currentPage + 1);
  const previousPage = () => setPage(currentPage - 1);
  const resetPage = () => setCurrentPage(1);

  const startIndex = totalItems === 0 ? 0 : (currentPage - 1) * safePageSize;
  const endIndex = Math.min(startIndex + safePageSize, totalItems);

  const paginatedItems = useMemo(
    () => items.slice(startIndex, endIndex),
    [items, startIndex, endIndex]
  );

  return {
    currentPage,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    paginatedItems,
    startIndex,
    endIndex,
    setPage,
    nextPage,
    previousPage,
    resetPage,
  };
}

