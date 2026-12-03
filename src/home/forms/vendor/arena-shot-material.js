// WebGL counterparts of the showcase node materials. Use Three's standard skinning,
// instancing, colour-space and fog chunks on the same camera as the arena.
import { MeshBasicMaterial } from "three";

export function arenaMaterial(
  options,
  uniforms,
  fragment,
  vertex = "",
  declarations = "",
) {
  const material = new MeshBasicMaterial(options);
  material.filmUniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const header = Object.keys(uniforms)
      .map(
        (k) =>
          "uniform " +
          (uniforms[k].value?.isTexture ? "sampler2D " : "float ") +
          k +
          ";",
      )
      .join("\n");
    const varying = "varying vec2 vFilmUv; varying float vFilmRim;\n";
    shader.vertexShader =
      header +
      "\n" +
      declarations +
      "\n" +
      varying +
      shader.vertexShader
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvFilmUv=uv;\n" + vertex,
        )
        .replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nvFilmRim=1.-abs(dot(normalize(normalMatrix*normal),normalize(-mvPosition.xyz)));",
        );
    shader.fragmentShader =
      header +
      "\n" +
      varying +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\n" + fragment,
      );
  };
  material.customProgramCacheKey = () => fragment + vertex + declarations;
  return material;
}
