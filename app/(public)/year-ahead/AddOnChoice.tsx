'use client';

import { track } from '@/lib/analytics';
import { YEAR_AHEAD_COPY } from './copy';
import styles from './page.module.css';

/**
 * The add-on page's two buttons. Each posts to the checkout route, which sends
 * the buyer on to Stripe; GA4 begin_checkout records what they chose.
 */
export default function AddOnChoice({
  subscriberId,
  yearAhead,
  guided,
}: {
  subscriberId: string | null;
  yearAhead: { name: string; price: number };
  guided: { name: string; price: number };
}) {
  const copy = YEAR_AHEAD_COPY.addOn;

  function onChoose(addGuided: boolean) {
    const items = [
      { item_id: 'year-ahead', item_name: yearAhead.name, price: yearAhead.price },
      ...(addGuided ? [{ item_id: 'guided', item_name: guided.name, price: guided.price }] : []),
    ];
    track('begin_checkout', {
      currency: 'USD',
      value: items.reduce((sum, item) => sum + item.price, 0),
      items,
      location: 'year_ahead',
      guided_addon: addGuided,
    });
  }

  return (
    <form method="post" action="/api/year-ahead/checkout" className={styles.actions}>
      {subscriberId && <input type="hidden" name="s" value={subscriberId} />}
      <button type="submit" name="guided" value="yes" className={styles.book} onClick={() => onChoose(true)}>
        {copy.add}
      </button>
      <button type="submit" name="guided" value="no" className={styles.skip} onClick={() => onChoose(false)}>
        {copy.skip}
      </button>
    </form>
  );
}
