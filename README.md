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
- [ ] Clear distinction between View mode & Edit Mode
- [ ] Rework UI
- [ ] Rework filters and option/control panel (collapsable fields)

### Rendering

##### Lighting

- [x] Deferred Rendering (Position, Normal)
- [x] Tone Mapping
- [x] Gamma Correction
- [x] Day/Night cycle
- [ ] Lights
- [ ] Shadow Mapping
- [ ] Light source object

##### 3D Models / Assets

- [x] Base Terrain
- [x] Build wall with multiple sub-brick (cube)
- [x] Preview brick wall
- [x] Preview with curvature showing
- [ ] Wall merging ?
- [ ] Upgrade default brick style
- [ ] Complexify brick architecture
- [ ] Texturing (Maybe Triplanar)

##### Environment

- [ ] Instance based environment rendering (tree, leaves, bush, rocks, grass)
- [ ] Npcs walking aroung (animals and critters) ?
- [ ] Beautifull water :eyes:
- [ ] SDF Clouds rendering ?

##### Optimization

- [x] Instancing
- [ ] Draw Indexed Data ?
- [ ] TAA ?

##### Post-processing:

- [ ] Multi layer voronoï
- [ ] Anti-aliasing
- [ ] Resize UV to adjust texture that are not squares
- [ ] Chromatic abberation
- [ ] Post proccessing stack
- [ ] Depth of field

### Utils

- [x] Debug View with deffered
- [x] Refactoring Inputs handling
- [ ] Add Option Menu for inputs
- [ ] Switching mode UI (wall placement, looking around, ...)
- [ ] Clean Up README.md
