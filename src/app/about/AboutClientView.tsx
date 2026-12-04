'use client';

import React from 'react';
import Link from 'next/link';
import styled from 'styled-components';
import { Navbar } from '@/components/navigation/Navbar';
import { Footer } from '@/components/navigation/Footer';
import { Box, Flex, Container, Text, Card, Button, Badge } from '@/components/ui/primitives';
import {
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';

const AboutHero = styled.section`
  padding: 64px 0 40px;
  background: ${({ theme }) =>
    theme.mode === 'dark'
      ? `
        radial-gradient(circle at 18% 20%, rgba(255, 107, 53, 0.12) 0%, transparent 50%),
        radial-gradient(circle at 82% 25%, rgba(139, 92, 246, 0.14) 0%, transparent 52%),
        #000000
      `
      : `
        radial-gradient(circle at 18% 20%, rgba(255, 107, 53, 0.08) 0%, transparent 52%),
        radial-gradient(circle at 82% 25%, rgba(139, 92, 246, 0.08) 0%, transparent 54%),
        #FFFFFF
      `};
  text-align: center;
`;

const ContentGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: 36px;
  margin: 48px 0;
  align-items: stretch;

  @media (min-width: 960px) {
    grid-template-columns: 1fr 1fr;
  }
`;

const FounderImageWrap = styled.div`
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid rgba(255, 107, 53, 0.28);
  box-shadow: ${({ theme }) =>
    theme.mode === 'dark'
      ? '0 16px 40px rgba(0, 0, 0, 0.55)'
      : '0 14px 36px rgba(0, 0, 0, 0.08)'};
  min-height: 420px;
  height: 100%;

  img {
    width: 100%;
    height: 100%;
    min-height: 420px;
    max-height: 540px;
    object-fit: cover;
    object-position: top center;
    display: block;
  }
`;

const PillarsGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
  margin-top: 24px;

  @media (min-width: 768px) {
    grid-template-columns: repeat(2, 1fr);
  }
`;

export function AboutClientView() {
  return (
    <>
      <Navbar />
      <main>
        <AboutHero>
          <Container>
            <Box maxWidth="640px" mx="auto">
              <Badge variant="dark" mb="10px">
                Philosophy & Mentorship
              </Badge>
              <h1
                style={{
                  fontSize: '28px',
                  fontWeight: 500,
                  letterSpacing: '-0.025em',
                  marginBottom: '8px',
                }}
              >
                About Learn with Umar
              </h1>
              <Text fontSize="13.5px" color="textSecondary" lineHeight="relaxed">
                An unapologetically rigorous educational platform engineered to train
                students and interns in Full Stack Web Development and Digital Marketing.
              </Text>
            </Box>
          </Container>
        </AboutHero>

        <Container style={{ paddingBottom: '72px' }}>
          <ContentGrid>
            {/* Left Side: Large Founder Photo */}
            <FounderImageWrap>
              <img src="/umar-nazir.jpg" alt="Umar Nazir" />
            </FounderImageWrap>

            {/* Right Side: Detailed Story & Vision */}
            <Flex flexDirection="column" justifyContent="center">
              <h2
                style={{
                  fontSize: '24px',
                  fontWeight: 500,
                  letterSpacing: '-0.02em',
                  marginBottom: '16px',
                }}
              >
                Who is Umar Nazir &amp; Why I Built This
              </h2>
              <Text fontSize="15px" color="textSecondary" lineHeight="relaxed" mb="14px">
                I&apos;m{' '}
                <a
                  href="https://umarnazir.vercel.app/"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: 'rgb(255, 107, 53)', fontWeight: 500, textDecoration: 'none' }}
                >
                  Umar Nazir
                </a>{' '}
                — a Full Stack Web Developer, Digital Marketer, and SEO Strategist.
                Over the years, I worked across production web applications,
                technical SEO audits, and performance marketing campaigns.
              </Text>
              <Text fontSize="15px" color="textSecondary" lineHeight="relaxed" mb="14px">
                For a long time, I felt that we hadn&apos;t truly learned, seen, or
                heard things the way they actually work in the real world. Most
                platforms either teach shallow theory or lock useful tools behind
                expensive paywalls, leaving learners unprepared for real execution.
              </Text>
              <Text fontSize="15px" color="textSecondary" lineHeight="relaxed" mb="18px">
                So I decided to build something that is genuinely useful — a
                single, practical ecosystem combining{' '}
                <strong>Full Stack Web Development</strong>,{' '}
                <strong>Digital Marketing</strong>, and <strong>SEOGram</strong>{' '}
                (a free, transparent SEO toolkit). And this is just the beginning —
                many more tools, labs, and learning modules are on the way.
              </Text>
              <Flex alignItems="center" gap="12px" flexWrap="wrap">
                <Button
                  as="a"
                  href="https://umarnazir.vercel.app/"
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="primary"
                  size="md"
                >
                  Visit Portfolio <ArrowRight size={14} />
                </Button>
                <Button as={Link} href="/seogram" variant="outline" size="md">
                  Explore SEOGram
                </Button>
              </Flex>
            </Flex>
          </ContentGrid>

          {/* Detailed Project Overview Below */}
          <Box mt="48px">
            <h2
              style={{
                fontSize: '22px',
                fontWeight: 500,
                letterSpacing: '-0.02em',
                marginBottom: '10px',
              }}
            >
              What This Platform Offers
            </h2>
            <Text fontSize="15px" color="textSecondary" lineHeight="relaxed" style={{ maxWidth: '720px' }}>
              Designed as an all-in-one learning and execution hub for students,
              developers, and marketers — with more capabilities continuously being added.
            </Text>
            <PillarsGrid>
              <Card>
                <h3 style={{ fontSize: '17px', fontWeight: 500, marginBottom: '8px' }}>
                  SEOGram — Free SEO Toolkit
                </h3>
                <Text fontSize="14px" color="textSecondary" lineHeight="relaxed">
                  Real website crawls, explainable scores, PageSpeed Insights,
                  on-page &amp; local SEO audits, keyword research, technical
                  diagnostics, and deployable generators — completely free.
                </Text>
              </Card>
              <Card>
                <h3 style={{ fontSize: '17px', fontWeight: 500, marginBottom: '8px' }}>
                  Full Stack Web Development
                </h3>
                <Text fontSize="14px" color="textSecondary" lineHeight="relaxed">
                  Documentation-first engineering tracks covering HTML, CSS,
                  JavaScript, React, Next.js, Node.js, and PostgreSQL — built
                  around real production architecture.
                </Text>
              </Card>
              <Card>
                <h3 style={{ fontSize: '17px', fontWeight: 500, marginBottom: '8px' }}>
                  Digital Marketing &amp; Growth
                </h3>
                <Text fontSize="14px" color="textSecondary" lineHeight="relaxed">
                  Practical training on Search Algorithms, Technical SEO, Google
                  Ads, Meta Ads, Conversion Rate Optimization, and Analytics.
                </Text>
              </Card>
              <Card>
                <h3 style={{ fontSize: '17px', fontWeight: 500, marginBottom: '8px' }}>
                  More Coming Soon
                </h3>
                <Text fontSize="14px" color="textSecondary" lineHeight="relaxed">
                  We are actively expanding the platform with new interactive
                  tools, real-world projects, and advanced modules to keep pace
                  with modern engineering and marketing.
                </Text>
              </Card>
            </PillarsGrid>
          </Box>
              <Text fontSize="13px" color="textSecondary" lineHeight="relaxed" mb="16px">
                <strong>Learn with Umar</strong> was founded to permanently bridge
                this gap. Inspired by the clarity and precision of world-class
                documentation systems (React, Next.js, MDN Web Docs, and Google
                Search Central), every topic on this platform is structured to build
                deep mental models rather than fleeting rote memorization.
              </Text>

              <h3
                style={{
                  fontSize: '15px',
                  fontWeight: 600,
                  letterSpacing: '-0.015em',
                  marginTop: '24px',
                  marginBottom: '12px',
                }}
              >
                Our Three Core Pillars
              </h3>

              <Box display="flex" flexDirection="column" gap="10px" mb="24px">
                <Card p="14px" bg="cardBg" border="1px solid" borderColor="border" borderRadius="8px">
                  <Flex alignItems="flex-start" gap="10px">
                    <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <Box>
                      <Text fontSize="13px" fontWeight="700" color="text" mb="2px">
                        1. Documentation-First Pedagogy
                      </Text>
                      <Text fontSize="12px" color="textSecondary" lineHeight="relaxed">
                        Students learn to read, write, and reference technical
                        documentation. We provide comprehensive syntax definitions,
                        concrete code examples, and links to verified official standards.
                      </Text>
                    </Box>
                  </Flex>
                </Card>

                <Card p="14px" bg="cardBg" border="1px solid" borderColor="border" borderRadius="8px">
                  <Flex alignItems="flex-start" gap="10px">
                    <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <Box>
                      <Text fontSize="13px" fontWeight="700" color="text" mb="2px">
                        2. Production-Grade Proof of Work
                      </Text>
                      <Text fontSize="12px" color="textSecondary" lineHeight="relaxed">
                        Rather than building uninspired todo apps, interns engineer
                        relational PostgreSQL SaaS databases, NestJS microservices,
                        and execute comprehensive 360° technical SEO audits with
                        verifiable client deliverables.
                      </Text>
                    </Box>
                  </Flex>
                </Card>

                <Card p="14px" bg="cardBg" border="1px solid" borderColor="border" borderRadius="8px">
                  <Flex alignItems="flex-start" gap="10px">
                    <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <Box>
                      <Text fontSize="13px" fontWeight="700" color="text" mb="2px">
                        3. Pure Black & White Minimal Architecture
                      </Text>
                      <Text fontSize="12px" color="textSecondary" lineHeight="relaxed">
                        Zero visual noise, zero bloated CSS frameworks. Pure Styled
                        Components and Styled System tokens providing a serene,
                        distraction-free study sanctuary.
                      </Text>
                    </Box>
                  </Flex>
                </Card>
              </Box>

            {/* Right Column: Platform Metrics & Callout */}
            <Box>
              <Card p={['16px', '20px']} bg="surface" border="1px solid" borderColor="border" borderRadius="10px" mb="20px">
                <Badge variant="dark" mb="10px">
                  Curriculum Overview
                </Badge>
                <h3 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '6px' }}>
                  A Complete Learning Experience
                </h3>
                <Text fontSize="12.5px" color="textSecondary" lineHeight="relaxed" mb="16px">
                  From zero experience to industry-ready software engineering and growth
                  agency operations.
                </Text>

                <Box display="flex" flexDirection="column" gap="8px" mb="20px">
                  <Flex justifyContent="space-between" alignItems="center" flexWrap="wrap" gap="4px" fontSize="11.5px" borderBottom="1px solid" borderColor="border" pb="5px">
                    <span style={{ opacity: 0.7 }}>Published Modules:</span>
                    <strong style={{ fontFamily: "'Cabinet Grotesk', 'Space Grotesk', sans-serif" }}>
                      40 Full Modules
                    </strong>
                  </Flex>
                  <Flex justifyContent="space-between" alignItems="center" flexWrap="wrap" gap="4px" fontSize="11.5px" borderBottom="1px solid" borderColor="border" pb="5px">
                    <span style={{ opacity: 0.7 }}>Documented Lessons:</span>
                    <strong style={{ fontFamily: "'Cabinet Grotesk', 'Space Grotesk', sans-serif" }}>
                      380+ Topics
                    </strong>
                  </Flex>
                  <Flex justifyContent="space-between" alignItems="center" flexWrap="wrap" gap="4px" fontSize="11.5px" borderBottom="1px solid" borderColor="border" pb="5px">
                    <span style={{ opacity: 0.7 }}>Portfolio Projects:</span>
                    <strong style={{ fontFamily: "'Cabinet Grotesk', 'Space Grotesk', sans-serif" }}>
                      24 Production Projects
                    </strong>
                  </Flex>
                  <Flex justifyContent="space-between" alignItems="center" flexWrap="wrap" gap="4px" fontSize="11.5px" borderBottom="1px solid" borderColor="border" pb="5px">
                    <span style={{ opacity: 0.7 }}>Styling Architecture:</span>
                    <strong>Styled Components & System</strong>
                  </Flex>
                  <Flex justifyContent="space-between" alignItems="center" flexWrap="wrap" gap="4px" fontSize="11.5px">
                    <span style={{ opacity: 0.7 }}>Framework:</span>
                    <strong>Next.js App Router & React 19</strong>
                  </Flex>
                </Box>

                <Button as={Link} href="/learning-paths" variant="primary" fullWidth size="md">
                  <span>Explore Learning Paths</span>
                  <ArrowRight size={13} />
                </Button>
              </Card>
            </Box>
        </Container>
      </main>
      <Footer />
    </>
  );
}
