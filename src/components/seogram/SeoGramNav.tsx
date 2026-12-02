'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import styled from 'styled-components';
import { usePathname } from 'next/navigation';
import { Box, Flex, Button, Text } from '@/components/ui/primitives';
import { SearchModal } from '@/components/common/SearchModal';
import { useAppTheme } from '@/context/ThemeContext';
import {
  Search,
  Menu,
  X,
  Activity,
  TrendingUp,
  Compass,
  FolderGit2,
  KeyRound,
  Link2,
  Sun,
  Moon,
  ChevronDown,
  Home,
} from 'lucide-react';

const NavWrapper = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 1000;
  padding: 8px 10px 0;
  background-color: transparent;
  pointer-events: none;
  transition: all 0.25s ease;

  @media (min-width: 480px) {
    padding: 8px 12px 0;
  }

  @media (min-width: 768px) {
    padding: 10px 16px 0;
  }
`;

const NavHeader = styled.header<{ $isScrolled: boolean }>`
  width: 100%;
  max-width: 1040px;
  margin: 0 auto;
  height: 52px;
  padding: 0 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-radius: 12px;
  pointer-events: auto;
  background-color: ${({ $isScrolled, theme }) =>
    $isScrolled ? theme.colors.navbarGlass : 'transparent'};
  backdrop-filter: ${({ $isScrolled }) =>
    $isScrolled ? 'blur(20px) saturate(180%)' : 'none'};
  -webkit-backdrop-filter: ${({ $isScrolled }) =>
    $isScrolled ? 'blur(20px) saturate(180%)' : 'none'};
  border: 1px solid
    ${({ $isScrolled, theme }) =>
      $isScrolled ? theme.colors.navbarBorder : 'transparent'};
  box-shadow: ${({ $isScrolled, theme }) =>
    $isScrolled
      ? theme.mode === 'dark'
        ? '0 8px 32px rgba(0, 0, 0, 0.5), 0 1px 3px rgba(0, 0, 0, 0.4)'
        : '0 8px 32px rgba(0, 0, 0, 0.08), 0 1px 3px rgba(0, 0, 0, 0.04)'
      : 'none'};
  transition:
    background-color 0.3s cubic-bezier(0.16, 1, 0.3, 1),
    backdrop-filter 0.3s cubic-bezier(0.16, 1, 0.3, 1),
    -webkit-backdrop-filter 0.3s cubic-bezier(0.16, 1, 0.3, 1),
    border-color 0.3s cubic-bezier(0.16, 1, 0.3, 1),
    box-shadow 0.3s cubic-bezier(0.16, 1, 0.3, 1);

  @media (min-width: 480px) {
    padding: 0 14px;
  }
`;

const NavPlaceholder = styled.div`
  height: 60px;
  width: 100%;
  pointer-events: none;
  visibility: hidden;

  @media (min-width: 768px) {
    height: 62px;
  }
`;

const BrandLogo = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  text-decoration: none;
  flex-shrink: 0;
  color: ${({ theme }) => theme.colors.text};
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);

  &:hover {
    opacity: 0.85;
  }
`;

const LogoBox = styled.div`
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background-color: ${({ theme }) => theme.colors.primary};
  color: ${({ theme }) => theme.colors.textInverse};
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
`;

const BrandName = styled.span`
  font-family: ${({ theme }) => theme.fonts.display};
  font-size: 14px;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: ${({ theme }) => theme.colors.text};
`;

const BrandTag = styled.span`
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 2px 6px;
  border-radius: 5px;
  background-color: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.border};
  color: ${({ theme }) => theme.colors.textMuted};

  @media (max-width: 640px) {
    display: none;
  }
`;

const NavList = styled.nav`
  display: none;
  align-items: center;
  gap: 2px;

  @media (min-width: 900px) {
    display: flex;
  }
`;

const NavItemLink = styled(Link)<{ $isActive?: boolean }>`
  font-size: 12.5px;
  font-weight: ${({ $isActive }) => ($isActive ? '600' : '500')};
  color: ${({ $isActive, theme }) =>
    $isActive ? theme.colors.text : theme.colors.textSecondary};
  padding: 6px 10px;
  border-radius: 7px;
  background-color: ${({ $isActive, theme }) =>
    $isActive
      ? theme.mode === 'dark'
        ? '#1F1F1F'
        : '#EBEBEB'
      : 'transparent'};
  transition: all 0.15s ease;
  white-space: nowrap;
  text-decoration: none;

  &:hover {
    color: ${({ theme }) => theme.colors.text};
    background-color: ${({ $isActive, theme }) =>
      $isActive
        ? theme.mode === 'dark'
          ? '#1F1F1F'
          : '#EBEBEB'
        : theme.colors.surface};
  }
`;

const SearchTriggerButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 9px;
  border-radius: 8px;
  background-color: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.border};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
  font-weight: 500;
  transition: all 0.15s ease;
  cursor: pointer;

  &:hover {
    border-color: ${({ theme }) => theme.colors.borderHover};
    color: ${({ theme }) => theme.colors.text};
    background-color: ${({ theme }) => theme.colors.background};
  }
`;

const SearchLabel = styled.span`
  display: none;
  @media (min-width: 640px) {
    display: inline;
  }
`;

const KbdShortcut = styled.kbd`
  display: none;
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 4px;
  background-color: ${({ theme }) => theme.colors.background};
  border: 1px solid ${({ theme }) => theme.colors.border};
  color: ${({ theme }) => theme.colors.textMuted};

  @media (min-width: 640px) {
    display: inline-block;
  }
`;

const ThemeToggleBtn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background-color: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.border};
  color: ${({ theme }) => theme.colors.textSecondary};
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    border-color: ${({ theme }) => theme.colors.borderHover};
    color: ${({ theme }) => theme.colors.text};
    background-color: ${({ theme }) => theme.colors.background};
  }
`;

const MoreWrapper = styled.div`
  position: relative;
  display: none;

  @media (min-width: 900px) {
    display: block;
  }
`;

const DropdownMenu = styled.div`
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: 240px;
  max-height: calc(100vh - 90px);
  overflow-y: auto;
  padding: 6px;
  border-radius: 12px;
  background-color: ${({ theme }) => theme.colors.background};
  border: 1px solid ${({ theme }) => theme.colors.border};
  box-shadow: ${({ theme }) =>
    theme.mode === 'dark'
      ? '0 16px 40px rgba(0, 0, 0, 0.65), 0 2px 6px rgba(0, 0, 0, 0.4)'
      : '0 16px 40px rgba(0, 0, 0, 0.12), 0 2px 6px rgba(0, 0, 0, 0.05)'};
  z-index: 1010;
`;

const DropdownItem = styled(Link)<{ $isActive?: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 7px 10px;
  border-radius: 7px;
  font-size: 12.5px;
  font-weight: ${({ $isActive }) => ($isActive ? '600' : '500')};
  color: ${({ $isActive, theme }) =>
    $isActive ? theme.colors.text : theme.colors.textSecondary};
  background-color: ${({ $isActive, theme }) =>
    $isActive
      ? theme.mode === 'dark'
        ? '#1F1F1F'
        : '#EBEBEB'
      : 'transparent'};
  text-decoration: none;
  transition: all 0.14s ease;

  &:hover {
    color: ${({ theme }) => theme.colors.text};
    background-color: ${({ theme }) => theme.colors.surface};
  }
`;

const DropdownDivider = styled.div`
  height: 1px;
  margin: 6px 4px;
  background-color: ${({ theme }) => theme.colors.border};
`;

const HamburgerButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px;
  border-radius: 8px;
  color: ${({ theme }) => theme.colors.text};
  cursor: pointer;
  background: transparent;
  border: none;

  &:hover {
    background-color: ${({ theme }) => theme.colors.surface};
  }

  @media (min-width: 900px) {
    display: none;
  }
`;

const MobileMenuBackdrop = styled.div<{ $isOpen: boolean }>`
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(4px);
  z-index: 998;
  opacity: ${({ $isOpen }) => ($isOpen ? 1 : 0)};
  pointer-events: ${({ $isOpen }) => ($isOpen ? 'auto' : 'none')};
  transition: opacity 0.2s ease;

  @media (min-width: 900px) {
    display: none;
  }
`;

const MobileMenuDrawer = styled.div<{ $isOpen: boolean }>`
  position: fixed;
  top: 72px;
  left: 12px;
  right: 12px;
  max-height: calc(100vh - 90px);
  overflow-y: auto;
  z-index: 999;
  background-color: ${({ theme }) => theme.colors.background};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 14px;
  padding: 12px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.25);
  transform: ${({ $isOpen }) =>
    $isOpen ? 'translateY(0) scale(1)' : 'translateY(-10px) scale(0.98)'};
  opacity: ${({ $isOpen }) => ($isOpen ? 1 : 0)};
  pointer-events: ${({ $isOpen }) => ($isOpen ? 'auto' : 'none')};
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);

  @media (min-width: 900px) {
    display: none;
  }
`;

const MobileNavLink = styled(Link)<{ $isActive?: boolean }>`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 8px;
  font-size: 13.5px;
  font-weight: ${({ $isActive }) => ($isActive ? '600' : '500')};
  color: ${({ $isActive, theme }) =>
    $isActive ? theme.colors.text : theme.colors.textSecondary};
  background-color: ${({ $isActive, theme }) =>
    $isActive
      ? theme.mode === 'dark'
        ? '#1F1F1F'
        : '#EBEBEB'
      : 'transparent'};
  text-decoration: none;

  &:hover {
    background-color: ${({ theme }) => theme.colors.surface};
    color: ${({ theme }) => theme.colors.text};
  }
`;

const mainNavLinks = [
  { label: 'Overview', href: '/seogram', icon: Activity },
  { label: 'Audit', href: '/seogram/audit', icon: TrendingUp },
  { label: 'PageSpeed', href: '/seogram/pagespeed', icon: Compass },
  { label: 'Domain', href: '/seogram/domain', icon: FolderGit2 },
  { label: 'Keywords', href: '/seogram/keywords', icon: KeyRound },
  { label: 'Backlinks', href: '/seogram/backlinks', icon: Link2 },
];

const moreNavLinks = [
  { label: 'Audit', href: '/seogram/audit' },
  { label: 'PageSpeed', href: '/seogram/pagespeed' },
  { label: 'On-Page', href: '/seogram/on-page' },
  { label: 'Keywords', href: '/seogram/keywords' },
  { label: 'Backlinks', href: '/seogram/backlinks' },
  { label: 'Domain', href: '/seogram/domain' },
  { label: 'Competitors', href: '/seogram/competitors' },
  { label: 'Local', href: '/seogram/local' },
  { label: 'Technical', href: '/seogram/technical' },
  { label: 'Utilities', href: '/seogram/utilities' },
  { label: 'Generators', href: '/seogram/generators' },
  { label: 'Reports', href: '/seogram/reports' },
  { label: 'Learn', href: '/seogram/learn' },
  { label: 'How to Use', href: '/seogram/how-to-use' },
];

export function SeoGramNav() {
  const pathname = usePathname();
  const { isDark, toggleTheme } = useAppTheme();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      setIsMobileMenuOpen(false);
      setIsMoreOpen(false);
    });
  }, [pathname]);

  useEffect(() => {
    if (isMobileMenuOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
        setIsMoreOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!isMoreOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setIsMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMoreOpen]);

  const isLinkActive = (href: string) => {
    if (href === '/seogram') {
      return pathname === '/seogram';
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      <NavWrapper data-seogram-nav>
        <NavHeader $isScrolled={isScrolled}>
          {/* SEOGram Brand Logo */}
          <BrandLogo href="/seogram" aria-label="SEOGram Home" title="SEOGram">
            <LogoBox>
              <Activity size={16} strokeWidth={2.4} />
            </LogoBox>
            <BrandName>SEOGram</BrandName>
            <BrandTag>Free</BrandTag>
          </BrandLogo>

          {/* Desktop Navigation Links */}
          <NavList>
            {mainNavLinks.map((link) => (
              <NavItemLink
                key={link.href}
                href={link.href}
                $isActive={isLinkActive(link.href)}
              >
                {link.label}
              </NavItemLink>
            ))}
          </NavList>

          {/* Action Buttons */}
          <Flex alignItems="center" gap="8px">
            <SearchTriggerButton
              onClick={() => setIsSearchOpen(true)}
              title="Search documentation (Cmd+K)"
            >
              <Search size={13} />
              <SearchLabel>Search docs...</SearchLabel>
              <KbdShortcut>⌘K</KbdShortcut>
            </SearchTriggerButton>

            <ThemeToggleBtn
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
            >
              {isDark ? <Sun size={15} /> : <Moon size={15} />}
            </ThemeToggleBtn>

            <MoreWrapper ref={moreRef}>
              <Button
                size="sm"
                variant="primary"
                onClick={() => setIsMoreOpen((prev) => !prev)}
                aria-expanded={isMoreOpen}
                aria-haspopup="menu"
              >
                More
                <ChevronDown
                  size={13}
                  style={{
                    transform: isMoreOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.15s ease',
                  }}
                />
              </Button>

              {isMoreOpen && (
                <DropdownMenu role="menu" aria-label="SEOGram tools">
                  {moreNavLinks.map((item) => (
                    <DropdownItem
                      key={item.href}
                      href={item.href}
                      role="menuitem"
                      $isActive={isLinkActive(item.href)}
                      onClick={() => setIsMoreOpen(false)}
                    >
                      {item.label}
                    </DropdownItem>
                  ))}
                  <DropdownDivider />
                  <DropdownItem
                    href="/"
                    role="menuitem"
                    onClick={() => setIsMoreOpen(false)}
                  >
                    <Flex alignItems="center" gap="6px">
                      <Home size={13} />
                      <span>Back to Home</span>
                    </Flex>
                  </DropdownItem>
                </DropdownMenu>
              )}
            </MoreWrapper>

            {/* Mobile Menu Hamburger */}
            <HamburgerButton
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? 'Close Navigation Menu' : 'Open Navigation Menu'}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </HamburgerButton>
          </Flex>
        </NavHeader>
      </NavWrapper>

      {/* Spacing placeholder for document flow */}
      <NavPlaceholder aria-hidden="true" />

      {/* Mobile Menu Backdrop */}
      <MobileMenuBackdrop
        $isOpen={isMobileMenuOpen}
        onClick={() => setIsMobileMenuOpen(false)}
        aria-hidden="true"
      />

      {/* Mobile Menu Drawer */}
      <MobileMenuDrawer $isOpen={isMobileMenuOpen}>
        <Flex
          alignItems="center"
          justifyContent="space-between"
          mb="8px"
          pb="8px"
          borderBottom="1px solid"
          borderColor="border"
        >
          <Text fontSize="11px" fontWeight="700" color="textMuted" letterSpacing="0.06em">
            SEOGRAM NAVIGATION
          </Text>
          <button
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Close menu"
            style={{
              padding: '4px',
              color: isDark ? '#A1A1AA' : '#888888',
              display: 'flex',
              alignItems: 'center',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </Flex>

        {/* Mobile Theme Toggle Row */}
        <Flex
          alignItems="center"
          justifyContent="space-between"
          p="8px 10px"
          mb="8px"
          borderRadius="8px"
          bg={isDark ? '#141414' : '#F5F5F5'}
          border="1px solid"
          borderColor="border"
        >
          <Flex alignItems="center" gap="8px">
            {isDark ? <Moon size={15} /> : <Sun size={15} />}
            <Text fontSize="12.5px" fontWeight="500">
              {isDark ? 'Dark Theme' : 'Light Theme'}
            </Text>
          </Flex>
          <Button
            size="sm"
            variant="outline"
            onClick={toggleTheme}
            style={{ height: '26px', padding: '2px 8px', fontSize: '11px' }}
          >
            {isDark ? 'Switch to Light' : 'Switch to Dark'}
          </Button>
        </Flex>

        <Box mb="8px">
          {mainNavLinks.map((link) => {
            const Icon = link.icon;
            const isActive = isLinkActive(link.href);
            return (
              <MobileNavLink
                key={link.href}
                href={link.href}
                $isActive={isActive}
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <Icon size={15} />
                {link.label}
              </MobileNavLink>
            );
          })}
        </Box>

        <DropdownDivider />

        <Box mb="8px">
          {moreNavLinks
            .filter((item) => !mainNavLinks.some((m) => m.href === item.href))
            .map((item) => (
              <MobileNavLink
                key={item.href}
                href={item.href}
                $isActive={isLinkActive(item.href)}
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {item.label}
              </MobileNavLink>
            ))}
        </Box>

        <DropdownDivider />

        <MobileNavLink href="/" onClick={() => setIsMobileMenuOpen(false)}>
          <Home size={15} />
          Back to Home
        </MobileNavLink>
      </MobileMenuDrawer>

      <SearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  );
}
