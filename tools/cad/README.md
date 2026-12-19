# Official myCobot 280 Pi model → web

The site's myCobot 280 Pi comes from Elephant Robotics' own 3D model, published on the product
drawings page of the myCobot 280 Pi documentation:
https://docs.elephantrobotics.com/docs/mycobot_280_pi_en/3-FunctionsAndApplications/8.SupportingResources/8.2-ProductDrawings/
(file: https://download.elephantrobotics.com/Product_3d_files/myCobot_280_PI_230708.STEP, 73.5 MB, not committed).

The joint chain the page animates is the URDF from elephantrobotics/mycobot_ros (BSD 3-Clause);
`mycobot_280_pi_urdf_reference.glb` holds its visual meshes and is used only to register the STEP.

Pipeline (offline, Node 20+; the converters are not project dependencies):

```
npm i --no-save occt-import-js three-mesh-bvh meshoptimizer @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
node --max-old-space-size=14000 inspect-step.mjs      # OpenCascade: tessellate (0.04 mm, 0.18 rad) with exact B-rep normals → step.bin
node --max-old-space-size=14000 convert.mjs preview   # bodies coloured by link, for inspection
node --max-old-space-size=14000 convert.mjs final     # 0.1 mm  → mycobot_280_pi_official.glb (copy into public/models)
node --max-old-space-size=14000 convert.mjs final-lite # 0.25 mm → mycobot_280_pi_official_lite.glb (copy into public/models)
POSE=0.6,-0.7,0.9,-0.6,0.8,1.2 node shoot.mjs /cad/mycobot_280_pi_official.glb pose   # articulation check over the URDF model
```

What `convert.mjs` does:
1. Rotates the STEP 90° about the vertical axis, converts millimetres to metres, and refines the
   offset to the URDF base frame by nearest-point registration (residual under 1 mm).
2. Assigns every body to the URDF link it rides on by weighted nearest-point voting.
3. Culls bodies that no ray from their surface can escape (internal screws, boards, servo internals).
4. Simplifies each body with attribute-aware mesh simplification, keeping the exact surface normals.
5. Bakes ambient occlusion per link into vertex colours (valid in every pose).
6. Writes one node per link, one primitive per finish, quantised and meshopt-compressed; the
   URDF's flat mounting plate (`g_base`) is carried across because the STEP has no plate.

# ABB IRB 2400 → web

The opening robot is ABB's IRB 2400, built from the visual meshes in the ROS-Industrial support
package `abb_irb2400_support` (https://github.com/ros-industrial/abb, Apache License 2.0; licence
text in `public/models/LICENSE-ros-industrial-abb.txt`). The link lengths and joint limits the
page's inverse kinematics use are the ones in that package's URDF.

```
# copy abb_irb2400_support/meshes/irb2400/visual/*.dae into tools/cad/irb2400/meshes/
cd tools/cad/irb2400
npm i --no-save three-mesh-bvh @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
node convert-irb.mjs   # one node per URDF link, link frames kept (z up, metres), normals creased at 35°
node bake-irb.mjs      # tessellate to 40 mm edges, bake per-link ambient occlusion into COLOR_0
node pack-irb.mjs      # quantised + meshopt → abb_irb2400.glb (copy into public/models)
```

The occlusion is baked per link (48 cosine-weighted rays per vertex against the link's own
surfaces, 60 mm range), so it stays correct in every pose and costs nothing at run time. The page
uses no screen-space occlusion: it was tried and rejected for grain and haloes.
