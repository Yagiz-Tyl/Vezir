"""Bir kez: Paşa ve piyon modelini seyrelt (PASA_MODEL içine .blend), ifade görsellerinin beyaz kenar saçağını temizle.
Kullanım: PASA_MODEL=<glb klasörü> PASA_IFADE=<temiz çıktı> python hazirla.py <asıl ifade klasörü>"""
import glob, os, sys
import bpy
import numpy as np
from PIL import Image
from scipy import ndimage as nd

M, I = os.environ['PASA_MODEL'], os.environ['PASA_IFADE']
for ad, oran in (('vezir-pasa', 0.2), ('piyon', 0.08)):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(M, ad + '.glb'))
    o = [q for q in bpy.data.objects if q.type == 'MESH'][0]; bpy.context.view_layer.objects.active = o; o.select_set(True)
    o.modifiers.new('d', 'DECIMATE').ratio = oran; bpy.ops.object.modifier_apply(modifier='d'); o.name = ad
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(M, ad + '.blend'))
os.makedirs(I, exist_ok=True)
for f in glob.glob(os.path.join(sys.argv[1], 'pasa-*.png')):
    a = np.array(Image.open(f)).astype(float); al = a[..., 3] / 255
    ic = nd.binary_erosion(al > 0.9, iterations=4); i = nd.distance_transform_edt(~ic, return_distances=False, return_indices=True)
    rgb = np.where(ic[..., None], a[..., :3], a[i[0], i[1], :3])            # kenar rengi içeriden taşınır
    al = nd.gaussian_filter(np.clip((nd.distance_transform_edt(al > 0.5) - 1.6) / 1.6, 0, 1), 0.6)
    Image.fromarray(np.dstack([rgb, al * 255]).round().astype('uint8')).save(os.path.join(I, os.path.basename(f)))
