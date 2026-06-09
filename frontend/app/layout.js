import './globals.css';
import { Toaster } from 'react-hot-toast';
import ThemeProvider from '../components/ThemeProvider';

export const metadata = {
  title: 'UniFlow – AI Business Automation Agent',
  description: 'One agent for Sales, HR & Projects – CRM+HRMS+PMS powered by AI',
  keywords: 'CRM, HRMS, PMS, AI Agent, Business Automation, Lead Scoring, Resume Screening',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-slate-50 dark:bg-surface-900 text-slate-900 dark:text-slate-100 antialiased">
        <ThemeProvider>
          {children}
          <Toaster
            position="top-right"
            toastOptions={{
              className: 'glass-card !bg-white dark:!bg-slate-800 !text-slate-900 dark:!text-slate-100',
              duration: 4000,
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
