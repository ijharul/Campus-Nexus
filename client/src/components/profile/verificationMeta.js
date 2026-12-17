export const getVerificationMeta = (status) => {
  switch (status) {
    case 'verified':
      return { label: 'Verified', tone: 'emerald' };
    case 'pending':
      return { label: 'Pending review', tone: 'amber' };
    case 'rejected':
      return { label: 'Verification declined', tone: 'rose' };
    default:
      return { label: 'Not verified', tone: 'slate' };
  }
};
