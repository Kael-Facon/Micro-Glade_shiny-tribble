Microglade:

A "Tiny Glade" like game in Typescript with homemade engine build in WebGPU.
Test the project at : https://kael-facon.github.io/Micro-Glade_shiny-tribble/

# Goal

The goal is for the project to include :

- Procedural generation
- Nice colors
- Nice post processing
- Interactivity

# Tasks

### General

- [x] Camera control
- [x] Placing wall
- [ ] "Draw" wall (maintaining mouse to draw wall path)
- [ ] Switch camera mode to move around point

### Rendering

- [x] Instancing
- [x] Base Terrain
- [x] Deferred Rendering (Position, Normal)
- [x] Build wall with multiple sub-brick (cube)
- [x] Preview brick wall
- [ ] Preview with curvature showing
- [ ] Wall merging ?
- [ ] Upgrade default brick style
- [ ] Complexify brick architecture
- [ ] Draw Indexed Data
- [ ] Lights
- [ ] Texturing (Maybe Triplanar)
- [ ] Instance based environment rendering (tree, leaves, bush, rocks, grass)
- [ ] Npcs walking aroung (animals and critters) ?
- [ ] Beautifull water :eyes:
- [ ] SDF Clouds rendering ?

### Post-processing:

- [ ] Multi layer voronoï
- [ ] Anti-aliasing
- [ ] Resize UV to adjust texture that are not squares
- [ ] Chromatic abberation
- [ ] Post proccessing stack

### Utils

- [x] Debug View with deffered
- [x] Refactoring Inputs handling
- [ ] Add Option Menu for inputs
- [ ] Switching mode UI (wall placement, looking around, ...)
- [ ] Clean Up README.md
