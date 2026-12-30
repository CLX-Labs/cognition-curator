import React, { useState } from 'react';

import { router, useLocalSearchParams } from 'expo-router';
import { contentReportReceiptSchema } from '@recollect/contracts';
import { api } from '../src/api';
import { useCommunityResource } from '../src/community-api';
import { FieldRow, FormScreen, PickerRow, Section, StatusRows } from '../src/form';
import { marketplaceApi } from '../src/marketplace-api';
import { Alert } from '../src/alert';

const reasons = [
  { value: 'inappropriate', title: 'Inappropriate content' },
  { value: 'harassment', title: 'Harassment' },
  { value: 'spam', title: 'Spam' },
  { value: 'other', title: 'Something else' },
] as const;
type Reason = (typeof reasons)[number]['value'];

/** Report a published deck, or a person and what they shared. */
export default function Report() {
  const { listingId, userId, shareId, name } = useLocalSearchParams<{
    listingId?: string;
    userId?: string;
    shareId?: string;
    name?: string;
  }>();
  const [reason, setReason] = useState<Reason>('inappropriate');
  const [details, setDetails] = useState('');
  const action = useCommunityResource('report:' + (listingId ?? userId), async () => true, false);
  async function send() {
    const body = { reason, ...(details.trim() ? { details: details.trim() } : {}) };
    const sent = await action.run('report', async (ownerId) =>
      listingId
        ? marketplaceApi.report(ownerId, listingId, body)
        : contentReportReceiptSchema.parse(
            await api.request('/v1/community/reports', {
              ownerId,
              method: 'POST',
              body: { targetUserId: userId, ...(shareId ? { shareId } : {}), ...body },
            }),
          ),
    );
    if (!sent) return;
    Alert.alert('Report received', 'Thank you for letting us know.');
    router.back();
  }
  return (
    <FormScreen
      title="Report"

      right={[
        {
          label: 'Send report',
          title: 'Send',
          prominent: true,
          disabled: !!action.busy,
          onPress: () => void send(),
        },
      ]}
    >
      <StatusRows loading={false} error={action.error} retry={() => void send()} />
      <Section
        title={name}
        footer={
          listingId
            ? undefined
            : 'Reporting does not automatically block them. Block a person from their page to stop contact and sharing.'
        }
      >
        <PickerRow<Reason>
          inline
          title="Reason"
          options={reasons}
          selected={reason}
          disabled={!!action.busy}
          onSelect={setReason}
        />
      </Section>
      <Section
        title="Anything else we should know?"
        footer="Optional. Include enough context to review your concern; avoid passwords or unrelated personal information."
      >
        <FieldRow
          label="Details"
          multiline
          value={details}
          onChangeText={setDetails}
          maxLength={2000}
          editable={!action.busy}
        />
      </Section>
    </FormScreen>
  );
}
