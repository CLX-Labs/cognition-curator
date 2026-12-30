import React from 'react';
import ReleasePanel from '../../src/release-panel';
import { FormScreen } from '../../src/form';

export default function AppVersion() {
  return (
    <FormScreen title="App version">
      <ReleasePanel />
    </FormScreen>
  );
}
