import { describe, expect, it } from 'vitest';

import placeEdits from '../src/utils/contacts/placeEdits';
import placesChanged from '../src/utils/contacts/placesChanged';

const place = (city: string, state = '', country = '') => ({ city, state, country });
const squamish = place('Squamish', 'British Columbia', 'Canada');
const lisbon = place('Lisbon', '', 'Portugal');
const denver = place('Denver', 'Colorado', 'United States');

describe('placesChanged', () => {
  it('edits the place the sheet opened with where it is now, after a place was added before it', () => {
    expect(placesChanged([denver, squamish, lisbon], squamish, place('Whistler'))).toEqual([
      denver,
      place('Whistler'),
      lisbon,
    ]);
  });

  it('removes the place the sheet opened with, not the one now at its old index', () => {
    expect(placesChanged([denver, squamish, lisbon], squamish, null)).toEqual([denver, lisbon]);
  });

  it('adds an edited place that was removed meanwhile at the end', () => {
    expect(placesChanged([lisbon], squamish, place('Whistler'))).toEqual([lisbon, place('Whistler')]);
  });

  it('leaves the places as they are when the removed place is gone already', () => {
    expect(placesChanged([lisbon, denver], squamish, null)).toEqual([lisbon, denver]);
  });

  it('finds a place stored as text by its value', () => {
    expect(placesChanged(['Squamish, British Columbia, Canada', lisbon], squamish, null)).toEqual([lisbon]);
  });
});

describe('placeEdits', () => {
  it('a place changed in the draft is an edit of it, and one taken out is a removal', () => {
    expect(placeEdits([denver, squamish, lisbon], [denver, place('Whistler')])).toEqual([
      { from: squamish, to: place('Whistler') },
      { from: lisbon, to: null },
    ]);
  });

  it('a place added in the draft is new, and the places it kept are no edit', () => {
    expect(placeEdits([squamish], [squamish, lisbon])).toEqual([{ from: null, to: lisbon }]);
  });

  it('replayed onto the places as stored now, keeps a place added meanwhile', () => {
    const stored = [squamish, denver];
    const edits = placeEdits([squamish], [place('Whistler')]);
    expect(edits.reduce((places, { from, to }) => placesChanged(places, from, to), stored)).toEqual([
      place('Whistler'),
      denver,
    ]);
  });
});
