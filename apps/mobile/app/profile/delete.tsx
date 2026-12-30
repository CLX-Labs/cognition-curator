import React from 'react';
import { AccountDeletionForm } from '../../src/account-deletion';
import { FormScreen } from '../../src/form';

export default function DeleteAccount() {
  return (
    <FormScreen title="Delete account">
      <AccountDeletionForm />
    </FormScreen>
  );
}
