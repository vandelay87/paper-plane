import { describe, expect, it } from 'vitest'
import { deriveSilhouette, type Design } from '@akli-dev/paper-plane'

const defaultDesign: Design = {
  wing: [
    { x: 0, y: 40 },
    { x: 95, y: 110 },
    { x: 95, y: 170 },
    { x: 0, y: 190 },
  ],
  noseFolds: 3,
  elevatorBend: 6,
  wingtipFold: 0,
}

describe('deriveSilhouette', () => {
  it('keeps the rough shape of the wing on a 10 mm grid', () => {
    expect(deriveSilhouette(defaultDesign)).toEqual({
      wing: [
        { x: 0, y: 40 },
        { x: 100, y: 110 },
        { x: 100, y: 170 },
        { x: 0, y: 190 },
      ],
    })
  })

  it('gives the same silhouette for the same design every time', () => {
    const copy: Design = JSON.parse(JSON.stringify(defaultDesign))
    expect(deriveSilhouette(copy)).toEqual(deriveSilhouette(defaultDesign))
  })

  it('cannot be traced back to the exact control points', () => {
    const nudged = {
      ...defaultDesign,
      wing: [
        { x: 0, y: 42 },
        { x: 97, y: 106 },
        { x: 95, y: 173 },
        { x: 0, y: 189 },
      ],
    }
    expect(deriveSilhouette(nudged)).toEqual(deriveSilhouette(defaultDesign))
  })

  it('leaves out the nose folds, elevator bend and wingtip fold', () => {
    const retrimmed = {
      ...defaultDesign,
      noseFolds: 0,
      elevatorBend: -4,
      wingtipFold: 12,
    }
    expect(deriveSilhouette(retrimmed)).toEqual(deriveSilhouette(defaultDesign))
  })

  it('merges control points that land on the same grid point', () => {
    const fineTip = defaultDesign.wing.toSpliced(2, 0, { x: 97, y: 112 })
    expect(
      deriveSilhouette({ ...defaultDesign, wing: fineTip }).wing
    ).toHaveLength(4)
  })

  it('tells clearly different planes apart', () => {
    const dart = {
      ...defaultDesign,
      wing: [
        { x: 0, y: 10 },
        { x: 60, y: 200 },
        { x: 0, y: 200 },
      ],
    }
    expect(deriveSilhouette(dart)).not.toEqual(deriveSilhouette(defaultDesign))
  })
})
