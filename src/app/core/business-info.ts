export interface BusinessInfo {
  name: string;
  tagline: string;
  addressLines: string[];
  phones: string[];
  upiId: string;
  upiPayeeName: string;
}

/**
 * Single source of truth for all business details used across the app
 * (nav, home hero, generated PDFs). Edit here to update everywhere.
 */
export const BUSINESS_INFO: BusinessInfo = {
  name: 'The Golden Caterers',
  tagline: 'Exquisite Flavors, Unforgettable Moments',
  addressLines: [
    'Shop No 1460-1461 Anant Market, Gokal Baazar,',
    'Rewari,',
    'Rewari,',
    'Haryana, India - 123401'
  ],
  phones: ['+91 70270 19757', '+91 94163 19757', '+91 92547 08090'],
  upiId: '7027019757@pthdfc',
  upiPayeeName: 'The Golden Caterers'
};
