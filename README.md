# Booworks

An experimental lab of satisfying, interactive, animated UI toys, themed around a cute ghost that follows you around.

This app doesn't really have a specific purpose - it's just a vehicle for high-detail interactive components that are satisfying in some way, with each one being a self-contained experiment in what modern CSS and `motion` can do.

## The ghost

The cursor ghost is shared through React context so any toy can make it speak or react. It trails a springy IK tail (goo-merged circles), and its speech bubble is anchored to its live screen position so the tail always points back at it. Real interactions in the lab feed the ghost's energy, rather than guessing at how you feel.

## Performance

The physics toys run on imperative `requestAnimationFrame` loops driving SVG/DOM directly, so dragging and bouncing never triggers per-frame React re-renders. SVG filter ids are generated per instance, so a toy rendered twice (in the grid and in its expanded modal) never collides on a shared filter.

## Built with

- `TypeScript`
- `React`
- `Vite`
- `motion`

## Running locally

1. `npm install`
2. `npm run dev`
