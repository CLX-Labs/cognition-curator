import { useEffect } from 'react';
import { router } from 'expo-router';

/** The marketplace is the Library's Discover side. This keeps existing links working. */
export default function MarketplaceLink() {
  useEffect(() => {
    router.dismissTo({ pathname: '/decks', params: { side: 'discover' } });
  }, []);
  return null;
}
