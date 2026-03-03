import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import * as React from "react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface WelcomeEmailProps {
  /** The organisation name entered at signup */
  companyName: string;
  /** The user's email address (shown in the footer for context) */
  email: string;
  /** URL for the primary CTA — either a direct login link or a Supabase
   *  email-confirmation link generated server-side */
  verifyUrl: string;
}

// ---------------------------------------------------------------------------
// Inline styles
// ---------------------------------------------------------------------------

const main: React.CSSProperties = {
  backgroundColor: "#f8fafc",
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
};

const container: React.CSSProperties = {
  margin: "0 auto",
  padding: "40px 20px",
  maxWidth: "560px",
};

const card: React.CSSProperties = {
  backgroundColor: "#ffffff",
  borderRadius: "12px",
  border: "1px solid #e2e8f0",
  padding: "40px",
};

const logoText: React.CSSProperties = {
  fontSize: "22px",
  fontWeight: "700",
  color: "#0f172a",
  letterSpacing: "-0.5px",
  margin: "0 0 32px",
};

const logoAccent: React.CSSProperties = {
  color: "#6366f1",
};

const h1: React.CSSProperties = {
  fontSize: "24px",
  fontWeight: "700",
  color: "#0f172a",
  margin: "0 0 8px",
  lineHeight: "1.3",
};

const subheading: React.CSSProperties = {
  fontSize: "16px",
  color: "#64748b",
  margin: "0 0 28px",
  lineHeight: "1.5",
};

const paragraph: React.CSSProperties = {
  fontSize: "15px",
  color: "#334155",
  lineHeight: "1.6",
  margin: "0 0 20px",
};

const buttonSection: React.CSSProperties = {
  textAlign: "center" as const,
  margin: "28px 0",
};

const button: React.CSSProperties = {
  backgroundColor: "#6366f1",
  borderRadius: "8px",
  color: "#ffffff",
  fontSize: "15px",
  fontWeight: "600",
  textDecoration: "none",
  padding: "13px 28px",
  display: "inline-block",
};

const divider: React.CSSProperties = {
  borderColor: "#e2e8f0",
  margin: "28px 0",
};

const featureGrid: React.CSSProperties = {
  margin: "0 0 20px",
};

const featureItem: React.CSSProperties = {
  fontSize: "14px",
  color: "#475569",
  margin: "0 0 8px",
  lineHeight: "1.5",
};

const footer: React.CSSProperties = {
  fontSize: "12px",
  color: "#94a3b8",
  lineHeight: "1.6",
  margin: "0",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function WelcomeEmail({ companyName, email, verifyUrl }: WelcomeEmailProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>
        Welcome to BrandGuard — {companyName} is ready to go.
      </Preview>

      <Body style={main}>
        <Container style={container}>
          <Section style={card}>
            {/* Logo */}
            <Text style={logoText}>
              Brand<span style={logoAccent}>Guard</span>
            </Text>

            {/* Headline */}
            <Heading style={h1}>You&apos;re all set, {companyName}!</Heading>
            <Text style={subheading}>
              Your organisation is ready on BrandGuard. Verify your email to get
              started.
            </Text>

            {/* Body */}
            <Text style={paragraph}>
              You&apos;ve been added as the <strong>owner</strong> of{" "}
              <strong>{companyName}</strong>. From your dashboard you can upload
              brand guidelines, run compliance checks, and invite your team.
            </Text>

            {/* CTA */}
            <Section style={buttonSection}>
              <Button style={button} href={verifyUrl}>
                Verify email &amp; get started
              </Button>
            </Section>

            {/* Feature list */}
            <Text style={paragraph}>
              Your free plan includes:
            </Text>
            <Section style={featureGrid}>
              <Text style={featureItem}>✓ &nbsp;10 compliance checks per month</Text>
              <Text style={featureItem}>✓ &nbsp;Up to 3 brand guideline documents</Text>
              <Text style={featureItem}>✓ &nbsp;100 MB file storage</Text>
              <Text style={featureItem}>✓ &nbsp;Unlimited team members</Text>
            </Section>

            <Hr style={divider} />

            {/* Footer */}
            <Text style={footer}>
              You&apos;re receiving this because you signed up for BrandGuard using{" "}
              <strong>{email}</strong>. If you didn&apos;t create this account, you can
              safely ignore this email.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export default WelcomeEmail;
