Microglade:

A "Tiny Glade" like game in Typescript with homemade engine build in WebGPU.
Test the project at : https://kael-facon.github.io/Micro-Glade_shiny-tribble/

# Goal

The goal is for the project to include :

- Procedural generation
- Nice colors
- Nice post processing
- Interactivity

# Usage

## Modes

Switch between **Building** and **Visiting** mode by pressing the `V` key.

### Building Mode

- **Left mouse**: place wall in the scene.
- **Right mouse drag**: orbit around the scene.
- **Mouse wheel drag** or **Right mouse drag + Shift**: move the orbit target.
- **Mouse wheel**: zoom in and out.

### View Mode

- **Left mouse drag:** move the orbit target.
- **Right mouse drag:** orbit around the scene.
- **Mouse wheel drag:** move the orbit target.
- **Mouse wheel:** zoom in and out.

# Tasks

### General

- [x] Camera control
- [x] Placing wall
- [ ] "Draw" wall (maintaining mouse to draw wall path)
- [x] Clear distinction between View mode & Edit Mode
- [x] Rework UI
- [x] Rework filters and option/control panel (collapsable fields)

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
- [x] Switching mode UI (wall placement, looking around, ...)
- [ ] Clean Up README.md
