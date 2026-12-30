import React from 'react';
import { BlockedPeople } from '../../src/community-safety';
import { FormScreen } from '../../src/form';

export default function Blocked() {
  return (
    <FormScreen title="Blocked people">
      <BlockedPeople />
    </FormScreen>
  );
}
