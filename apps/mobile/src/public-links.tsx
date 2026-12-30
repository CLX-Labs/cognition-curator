import React from 'react';
import { WebRow } from './form';

export const PRIVACY_URL = 'https://recollect-ai.netlify.app/privacy/';
export const SUPPORT_URL = 'https://recollect-ai.netlify.app/support/';

/** Rows for a form page. */
export default function PublicLinks() {
  return (
    <>
      <WebRow title="Privacy policy" url={PRIVACY_URL} />
      <WebRow title="Support" url={SUPPORT_URL} />
    </>
  );
}
