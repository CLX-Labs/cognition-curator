import React from 'react';
import { AIPermissionSection, useAIConsent } from '../../src/ai-consent-ui';
import { FormScreen } from '../../src/form';
import { useStore } from '../../src/store';

export default function AIPermission() {
  const consent = useAIConsent(useStore().repository);
  return (
    <FormScreen title="AI permission">
      <AIPermissionSection consent={consent} />
    </FormScreen>
  );
}
