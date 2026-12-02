'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import styled from 'styled-components';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const CarouselShell = styled.div`
  position: relative;
  width: 100%;
`;

const CarouselHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
`;

const CarouselTitle = styled.h3`
  font-size: 16px;
  font-weight: 650;
  letter-spacing: -0.015em;
  color: ${({ theme }) => theme.colors.text};
  margin: 0;
`;

const Controls = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const NavBtn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid
    ${({ theme }) =>
      theme.mode === 'dark' ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.1)'};
  background: ${({ theme }) =>
    theme.mode === 'dark' ? 'rgba(20, 20, 20, 0.75)' : 'rgba(255, 255, 255, 0.8)'};
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: ${({ theme }) => theme.colors.text};
  cursor: pointer;
  transition: all 0.18s ease;

  &:hover:not(:disabled) {
    transform: translateY(-1px);
    border-color: ${({ theme }) => theme.colors.borderHover};
    background: ${({ theme }) => theme.colors.surface};
  }

  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
`;

const Track = styled.div`
  display: flex;
  gap: 16px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scroll-behavior: smooth;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  padding: 4px 2px 10px;

  &::-webkit-scrollbar {
    display: none;
  }

  & > * {
    flex: 0 0 86%;
    scroll-snap-align: start;

    @media (min-width: 640px) {
      flex: 0 0 calc((100% - 16px) / 2);
    }

    @media (min-width: 960px) {
      flex: 0 0 calc((100% - 32px) / 3);
    }
  }
`;

export function CardCarousel({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollState();
    window.addEventListener('resize', updateScrollState);
    return () => window.removeEventListener('resize', updateScrollState);
  }, [updateScrollState]);

  const scrollByPage = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(el.clientWidth * 0.85, 280);
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  return (
    <CarouselShell>
      <CarouselHeader>
        {title ? <CarouselTitle>{title}</CarouselTitle> : <div />}
        <Controls>
          <NavBtn
            type="button"
            onClick={() => scrollByPage(-1)}
            disabled={!canPrev}
            aria-label="Previous cards"
          >
            <ChevronLeft size={16} />
          </NavBtn>
          <NavBtn
            type="button"
            onClick={() => scrollByPage(1)}
            disabled={!canNext}
            aria-label="Next cards"
          >
            <ChevronRight size={16} />
          </NavBtn>
        </Controls>
      </CarouselHeader>
      <Track ref={trackRef} onScroll={updateScrollState}>
        {children}
      </Track>
    </CarouselShell>
  );
}
